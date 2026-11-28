import {AppError} from "../core/validation";
/** Sanitized classification, never provider bodies or destinations. */
export class ProviderFailure extends AppError {constructor(public readonly code:string,public readonly retryable:boolean){super(retryable?"Provider temporarily unavailable":"Provider delivery requires attention",retryable?503:502);}}
