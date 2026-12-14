import { App, Form, Input, InputNumber, Modal } from 'antd'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { useReviseJobCardQty } from '../hooks/useJobCards'

export interface EditJobCardQtyModalProps {
  open: boolean
  onClose: () => void
  jobCardId: string
  currentQty: number
}

interface EditQtyValues {
  newQty: number
  reason: string
}

/** Revises a job card's ordered qty. The floor (done + in progress) is ERP-BE's
 *  check, and its message is shown as-is. Down to what's already in store
 *  completes the card there. */
export const EditJobCardQtyModal: FC<EditJobCardQtyModalProps> = ({
  open,
  onClose,
  jobCardId,
  currentQty,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<EditQtyValues>()
  const { mutateAsync: revise, isPending } = useReviseJobCardQty(jobCardId)

  const handleOk = async () => {
    const values = await form.validateFields()
    try {
      await revise(values)
      message.success(`Quantity changed from ${currentQty} to ${values.newQty}`)
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title="Edit Job Card Quantity"
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      okText="Save"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false} initialValues={{ newQty: currentQty }}>
        <Form.Item label="Current Qty">
          <InputNumber value={currentQty} disabled style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          label="New Qty"
          name="newQty"
          rules={[
            { required: true, message: 'New qty is required' },
            {
              validator: (_, value) =>
                value === currentQty
                  ? Promise.reject(new Error('Enter a qty different from the current one'))
                  : Promise.resolve(),
            },
          ]}
        >
          <InputNumber min={0.001} style={{ width: '100%' }} autoFocus />
        </Form.Item>
        <Form.Item
          label="Reason"
          name="reason"
          rules={[{ required: true, whitespace: true, message: 'Reason is required' }]}
        >
          <Input.TextArea rows={3} maxLength={255} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
