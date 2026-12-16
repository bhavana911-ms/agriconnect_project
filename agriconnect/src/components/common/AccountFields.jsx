// The fields every registration form has: name, email, phone, password.
import { TextField } from './TextField'

export default function AccountFields({ values, onChange, errors, nameLabel = 'Full name' }) {
  return (
    <>
      <TextField label={nameLabel} name="fullName" value={values.fullName} onChange={onChange}
        error={errors.fullName} autoComplete="name" />
      <TextField label="Email" name="email" type="email" value={values.email} onChange={onChange}
        error={errors.email} autoComplete="email" hint="Used to log in." />
      <TextField label="Phone number" name="phone" type="tel" value={values.phone} onChange={onChange}
        error={errors.phone} autoComplete="tel" placeholder="9876543210" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Password" name="password" type="password" value={values.password}
          onChange={onChange} error={errors.password} autoComplete="new-password"
          hint="8+ characters, with letters and a number." />
        <TextField label="Confirm password" name="confirmPassword" type="password"
          value={values.confirmPassword} onChange={onChange} error={errors.confirmPassword}
          autoComplete="new-password" />
      </div>
    </>
  )
}
