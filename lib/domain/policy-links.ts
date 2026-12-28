/** Platform origin is configured by the server; an empty origin is a platform-relative preview. */
export function policyLinks(platformOrigin=""){return {terms:platformOrigin+"/terms",privacy:platformOrigin+"/terms#privacy"};}
