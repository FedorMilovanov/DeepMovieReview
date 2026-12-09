/** Types for the shared brand-name reader used by both the audits and the TS tests. */

export declare const RETIRED_SITE_NAMES: string[];

export declare function readSiteName(path?: string): string;

export declare function retiredNames(siteName: string): string[];

export declare function brandNamePattern(siteName: string, retired?: string[]): RegExp;

export declare function brandVisibleText(markup: string): string;

export declare function brandWordmarkMarkup(source: string): string;

export declare function accessibleNameContains(label: string, visible: string): boolean;
