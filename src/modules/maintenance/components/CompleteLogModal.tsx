import { App, DatePicker, Form, InputNumber } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { Modal } from '@/components/ui/Modal'
import type { MaintenanceLog } from '@/types/maintenance'
import { useCompleteMaintenanceLog } from '../hooks/useMaintenance'

export interface CompleteLogModalProps {
  log?: MaintenanceLog
  onClose: () => void
}

/** Closes an in-progress repair; ERP-BE works the downtime out from its start time. */
export const CompleteLogModal: FC<CompleteLogModalProps> = ({ log, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<{ completedAt: Dayjs; cost?: number }>()
  const { mutateAsync: complete, isPending } = useCompleteMaintenanceLog()

  const handleOk = async () => {
    if (!log) return
    const values = await form.validateFields()
    try {
      await complete({
        id: log.id,
        payload: { completed_at: values.completedAt.toISOString(), cost: values.cost ?? null },
      })
      message.success('Maintenance marked done')
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title={`Mark maintenance done — ${log?.machineName ?? ''}`}
      open={!!log}
      onOk={handleOk}
      onCancel={onClose}
      okText="Mark Done"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false} initialValues={{ completedAt: dayjs() }}>
        <Form.Item
          label="Maintenance Done Time"
          name="completedAt"
          rules={[
            { required: true, message: 'Required' },
            {
              validator: async (_, value?: Dayjs) => {
                if (value && log?.startedAt && value.isBefore(dayjs(log.startedAt)))
                  throw new Error('Cannot be before the repair started')
              },
            },
          ]}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item label="Cost" name="cost">
          <InputNumber min={0} style={{ width: '100%' }} placeholder="Repair cost" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
