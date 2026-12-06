import { App, Col, DatePicker, Form, InputNumber, Row, Statistic } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { deferMount } from '@/components/ui/deferMount'
import type { LabourCost } from '@/types/production'
import { useSaveLabourCost } from '../hooks/useCosting'

// ERP-BE keeps the month as its English name, e.g. "April".
const MONTHS = Array.from({ length: 12 }, (_, i) =>
  dayjs().startOf('year').month(i).format('MMMM').toLowerCase(),
)
const monthIndex = (name: string) => MONTHS.indexOf(name.trim().toLowerCase())

interface FormValues {
  month: Dayjs
  entryDate: Dayjs
  totalCasting: number
  totalSalary: number
}

export interface LabourCostDrawerProps {
  open: boolean
  entry?: LabourCost
  onClose: () => void
}

const LabourCostDrawerInner: FC<LabourCostDrawerProps> = ({ open, entry, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: save, isPending } = useSaveLabourCost()
  const casting = Form.useWatch('totalCasting', form)
  const salary = Form.useWatch('totalSalary', form)

  useEffect(() => {
    if (!open) return
    if (entry)
      form.setFieldsValue({
        month: dayjs()
          .startOf('year')
          .year(entry.year)
          .month(Math.max(0, monthIndex(entry.month))),
        entryDate: dayjs(entry.entryDate),
        totalCasting: entry.totalCasting,
        totalSalary: entry.totalSalary,
      })
    else form.resetFields()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    try {
      await save({
        id: entry?.id,
        payload: {
          month: values.month.format('MMMM'),
          year: values.month.year(),
          entry_date: values.entryDate.format('YYYY-MM-DD'),
          total_casting: values.totalCasting,
          total_salary: values.totalSalary,
        },
      })
      message.success(entry ? 'Labour cost updated' : 'Labour cost added')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title={entry ? 'Edit Labour Cost' : 'Add Labour Cost'}
      open={open}
      width={520}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText={entry ? 'Save' : 'Add'}
    >
      <Form form={form} layout="vertical" initialValues={{ entryDate: dayjs() }}>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item label="Month" name="month" rules={[{ required: true, message: 'Required' }]}>
              <DatePicker picker="month" format="MMMM YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Entry Date"
              name="entryDate"
              rules={[{ required: true, message: 'Required' }]}
            >
              <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Total Casting (kg)"
              name="totalCasting"
              rules={[{ required: true, message: 'Required' }]}
            >
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Total Salary (₹)"
              name="totalSalary"
              rules={[{ required: true, message: 'Required' }]}
            >
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Statistic
          title="Cost Per Kg (₹)"
          value={casting > 0 && salary != null ? salary / casting : '—'}
          precision={4}
        />
      </Form>
    </FormDrawer>
  )
}

export const LabourCostDrawer = deferMount(LabourCostDrawerInner)
