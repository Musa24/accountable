import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Field } from './Field.tsx'

it('links its visible label to the field', () => {
  render(
    <Field id="deal-name" label="Name">
      <input />
    </Field>,
  )
  expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveAttribute('aria-invalid')
})

it('says "(optional)" where it applies', () => {
  render(
    <Field id="org-website" label="Website" optional>
      <input />
    </Field>,
  )
  expect(screen.getByLabelText('Website (optional)')).toBe(screen.getByRole('textbox'))
})

it('describes the field with its hint', () => {
  render(
    <Field id="deal-probability" label="Probability of close (%)" hint="Won is always 100%.">
      <input />
    </Field>,
  )
  expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Won is always 100%.')
})

it('shows an error under the field in place of the hint, linked to it and marking it invalid', () => {
  render(
    <Field id="deal-name" label="Name" hint="As the customer would say it" error="Enter a name">
      <input />
    </Field>,
  )
  const field = screen.getByRole('textbox', { name: 'Name' })
  expect(field).toHaveAccessibleDescription('Enter a name')
  expect(field).toHaveAttribute('aria-invalid', 'true')
  expect(screen.queryByText('As the customer would say it')).not.toBeInTheDocument()
})

it('hands the links to a control wrapped in something else', () => {
  render(
    <Field id="deal-stage" label="Stage" error="Choose a stage">
      {(props) => (
        <div>
          <select {...props}>
            <option value="new">New</option>
          </select>
        </div>
      )}
    </Field>,
  )
  const stage = screen.getByRole('combobox', { name: 'Stage' })
  expect(stage).toHaveAccessibleDescription('Choose a stage')
  expect(stage).toHaveAttribute('aria-invalid', 'true')
})
