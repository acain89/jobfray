import {AppError} from "./validation";
export function workerMode(value:string|null){if(value!=="read_only"&&value!=="nonfinancial"&&value!=="financial")throw new AppError("Explicit supported worker mode required",400);return value;}
