// Synthetic OCR initialization stall; used only by the process-supervisor regression.
process.send({type:"usage",rssBytes:process.memoryUsage().rss,phase:"initialization"});
setInterval(()=>{},1000);
