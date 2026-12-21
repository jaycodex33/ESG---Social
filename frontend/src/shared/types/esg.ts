export type EsgPillar = 'social';

export type SocialModuleId =
  | 'employeeDetails'
  | 'employeeWelfare'
  | 'safety'
  | 'sustainability'
  | 'posh';

export type ModuleId = SocialModuleId;

export type FieldType =
  | 'text'
  | 'number'
  | 'email'
  | 'select'
  | 'autocomplete'
  | 'multiautocomplete'
  | 'date'
  | 'datetime-local'
  | 'time'
  | 'datetime-local'
  | 'file'
  | 'image'
  | 'textarea'
  | 'auto';

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  section: string;
  options?: string[];
  /** Dynamic suggestion resolver based on current form values (e.g. Industry -> suggested values) */
  getSuggestions?: (values: Record<string, string | number>) => string[];
  placeholder?: string;
  /** Minimum typed characters before showing search suggestions */
  minSearchChars?: number;
  unit?: string;
  required?: boolean;
  /** Conditionally required based on current form values (e.g. required when another field is "Yes") */
  requiredWhen?: (values: Record<string, string | number>) => boolean;
  step?: string;
  hint?: string;
  autoKind?: 'generated' | 'filled' | 'calculated' | 'date' | 'time' | 'status';
  defaultValue?: string;
  accept?: string;
}

export interface SubModuleTag {
  code: string;
  label: string;
  section: string;
  iconKey: string;
}

export interface EsgRecord {
  id: string;
  createdAt: string;
  [key: string]: string | number | undefined;
}

export interface ModuleConfig {
  id: ModuleId;
  pillar: EsgPillar;
  name: string;
  shortName: string;
  subtitle: string;
  badgeLabel: string;
  subModules: SubModuleTag[];
  sections: string[];
  fields: FieldDefinition[];
  computeAutoFields: (
    values: Record<string, string | number>,
    context?: { subCode?: string; recordId?: string }
  ) => Record<string, string | number>;
}
