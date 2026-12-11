export interface AuthField {
  name: string
  label: string
  placeholder?: string
  type?: 'text' | 'email' | 'password'
  inputMode?: 'numeric'
}

export const JOURNAL_NAME_FIELD: AuthField = {
  name: 'journalName',
  label: 'Journal name',
}

export const RUBRIC_ID_FIELD: AuthField = {
  name: 'rubricId',
  label: 'Rubric ID',
  placeholder: 'e.g. rb_seed_general_v2',
}

export const EMAIL_FIELD: AuthField = {
  name: 'email',
  label: 'Email',
  placeholder: 'you@example.org',
  type: 'email',
}

// https://stackoverflow.com/questions/34952392/simple-way-to-hash-password-client-side-right-before-submitting-form
// https://stackoverflow.com/a/64385671
// its probably fine for this project/might even be best practice -268
// nvm, prof said hash!! so we have to figure out how -268
export const PASSWORD_FIELD: AuthField = {
  name: 'password',
  label: 'Password',
  type: 'password',
}
