import { App, Form, Skeleton, Space } from 'antd'
import type { FC, MouseEventHandler, ReactNode } from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import type { DrawerProps } from '@/components/ui/Drawer'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { StatusBadgeStatus } from '@/components/ui/StatusBadge'

export interface FormDrawerProps extends Omit<DrawerProps, 'footer'> {
  /** Shown as a tag next to the title — e.g. the record's current workflow status. */
  status?: StatusBadgeStatus
  statusLabel?: string
  onSubmit?: MouseEventHandler<HTMLElement>
  onCancel?: MouseEventHandler<HTMLElement>
  submitText?: string
  cancelText?: string
  /** Puts the submit button in a loading state and disables it. */
  submitting?: boolean
  /** The record being edited is still loading — show a skeleton instead of a
   *  form whose fields are about to be filled in underneath the user. */
  loading?: boolean
  submitDisabled?: boolean
  /** Hide the Cancel/Submit footer entirely — for a read-only side panel. */
  hideFooter?: boolean
  /** Extra actions rendered to the left of Cancel/Submit (e.g. a Delete button). */
  extraFooter?: ReactNode
}

// Drawer pre-wired for "long form that doesn't deserve its own page": title +
// optional status tag, Cancel/Submit footer, scrollable body. Compose the body
// out of Form + FormField/FormSection like you would inside Modal.
export const FormDrawer: FC<FormDrawerProps> = ({
  title,
  status,
  statusLabel,
  onSubmit,
  onCancel,
  onClose,
  submitText = 'Submit',
  cancelText = 'Cancel',
  submitting = false,
  loading = false,
  submitDisabled = false,
  hideFooter = false,
  extraFooter,
  children,
  ...props
}) => {
  const { modal } = App.useApp()
  // Set by any edit the user makes in a form inside the drawer (pre-filling an
  // edit form with setFieldsValue doesn't count), cleared whenever it reopens.
  const [dirty, setDirty] = useState(false)
  const [wasOpen, setWasOpen] = useState(props.open)
  if (wasOpen !== props.open) {
    setWasOpen(props.open)
    if (props.open) setDirty(false)
  }

  // Closing a form that holds typed work asks first, so one stray click on the
  // ✕, Cancel or Esc doesn't throw away a 20-line document.
  const guard =
    <E,>(close: ((event: E) => void) | undefined) =>
    (event: E) => {
      if (!dirty || submitting) return close?.(event)
      modal.confirm({
        title: 'Discard unsaved changes?',
        content: 'What you typed in this form will be lost.',
        okText: 'Discard',
        okButtonProps: { danger: true },
        cancelText: 'Keep editing',
        onOk: () => {
          setDirty(false)
          close?.(event)
        },
      })
    }
  const handleClose = guard(onClose)

  return (
    <Drawer
      title={
        status ? (
          <Space wrap style={{ maxWidth: '100%' }}>
            <span>{title}</span>
            <StatusBadge status={status} label={statusLabel} />
          </Space>
        ) : (
          title
        )
      }
      onClose={handleClose}
      // A click outside the drawer must not close a form mid-entry.
      maskClosable={false}
      footer={
        hideFooter ? null : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              flexWrap: 'wrap',
              gap: 8,
              width: '100%',
            }}
          >
            {extraFooter}
            <Button onClick={onCancel ? guard(onCancel) : handleClose}>{cancelText}</Button>
            <Button
              type="primary"
              loading={submitting}
              disabled={submitDisabled || loading}
              onClick={event => {
                // Submit handlers await form.validateFields(), which rejects with
                // antd's validation error when the form is invalid. The form is
                // already showing those messages, so that rejection is expected
                // and must not surface as an uncaught error; anything else still does.
                void Promise.resolve(onSubmit?.(event)).catch((error: unknown) => {
                  if (!(error && typeof error === 'object' && 'errorFields' in error)) throw error
                })
              }}
            >
              {submitText}
            </Button>
          </div>
        )
      }
      {...props}
    >
      {loading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Form.Provider onFormChange={() => setDirty(true)}>{children}</Form.Provider>
      )}
    </Drawer>
  )
}
