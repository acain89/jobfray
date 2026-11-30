export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_HINT = "At least 8 characters, including one capital letter and one number. Special characters are allowed.";
export const NEW_PASSWORD_PATTERN = "(?=.*[A-Z])(?=.*[0-9]).{8,128}";

/** New credentials only. Existing passwords remain usable at sign-in. */
export function newPasswordError(value: unknown): string | null {
    if(typeof value!=="string"||!value.length)return "Enter a password.";
    if (value.length > PASSWORD_MAX_LENGTH)
        return "Use a password of no more than 128 characters.";
    const missing:string[]=[];
    if(value.length<PASSWORD_MIN_LENGTH)missing.push("Use at least 8 characters.");
    if(!/[A-Z]/.test(value))missing.push("Include at least one capital letter.");
    if(!/[0-9]/.test(value))missing.push("Include at least one number.");
    if(missing.length)return missing.join(" ");
    return null;
}
