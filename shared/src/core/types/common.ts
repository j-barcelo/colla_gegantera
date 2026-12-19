export interface FilterDropdownOption<T extends string = string> {
  id: T;
  label: string;
}

export interface FormOption {
  value: string;
  label: string;
  note?: string;
}
