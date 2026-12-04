param([Parameter(Mandatory=$true)][string]$OriginalPath)
$ErrorActionPreference='Stop'
# Hard aggregate private-commit limit for the isolated Node/OCR process tree; controller excluded.
# Windows Job Objects are not a Linux cgroup; record that platform difference explicitly.
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class LogoMemoryJob {
 [StructLayout(LayoutKind.Sequential)] public struct Basic {public long User1,User2;public uint Flags;public UIntPtr Min,Max;public uint Active;public UIntPtr Affinity;public uint Priority,Scheduling;}
 [StructLayout(LayoutKind.Sequential)] public struct IO {public ulong A,B,C,D,E,F;}
 [StructLayout(LayoutKind.Sequential)] public struct Limits {public Basic Basic;public IO IO;public UIntPtr ProcessMemory,JobMemory,PeakProcess,PeakJob;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr attributes,string name);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int kind,ref Limits info,uint size);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int kind,out Limits info,uint size,IntPtr returned);
 static IntPtr job;
 public static void Start(){job=CreateJobObject(IntPtr.Zero,null);var info=new Limits();info.Basic.Flags=0x2200;info.JobMemory=(UIntPtr)(512UL*1024*1024);if(job==IntPtr.Zero||!SetInformationJobObject(job,9,ref info,(uint)Marshal.SizeOf(info)))throw new Exception("Unable to establish hard memory limit: "+Marshal.GetLastWin32Error());}
 public static void Attach(IntPtr process){if(!AssignProcessToJobObject(job,process))throw new Exception("Unable to attach isolated test process");}
 public static ulong Peak(){Limits info;if(!QueryInformationJobObject(job,9,out info,(uint)Marshal.SizeOf(typeof(Limits)),IntPtr.Zero))throw new Exception("Unable to query memory job");return info.PeakJob.ToUInt64();}
}
"@
[LogoMemoryJob]::Start()
$startInfo=New-Object System.Diagnostics.ProcessStartInfo
$startInfo.FileName=(Get-Command node.exe).Source
$startInfo.Arguments='--import tsx scripts/logo-resource-gate.mjs "'+$OriginalPath+'"'
$startInfo.UseShellExecute=$false
$startInfo.CreateNoWindow=$true
$startInfo.WindowStyle=[Diagnostics.ProcessWindowStyle]::Hidden
$startInfo.RedirectStandardInput=$true
$startInfo.RedirectStandardOutput=$true
$startInfo.RedirectStandardError=$true
$process=[Diagnostics.Process]::Start($startInfo)
[LogoMemoryJob]::Attach($process.Handle)
$stdout=$process.StandardOutput.ReadToEndAsync()
$stderr=$process.StandardError.ReadToEndAsync()
$process.StandardInput.WriteLine('start')
$process.StandardInput.Close()
$process.WaitForExit()
Write-Output $stdout.GetAwaiter().GetResult()
Write-Output $stderr.GetAwaiter().GetResult()
Write-Output ('{"hardAggregatePrivateCommitLimitMiB":512,"peakAggregatePrivateCommitMiB":'+[Math]::Round([LogoMemoryJob]::Peak()/1MB)+',"platform":"Windows Job Object","controllerOutsideLimit":true,"linuxCgroupVerified":false}')
if($process.ExitCode -ne 0){throw 'Constrained logo lifecycle acceptance failed.'}
