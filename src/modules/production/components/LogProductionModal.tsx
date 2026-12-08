import { Alert, App, Button, Col, Form, InputNumber, Row, Space, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { DataTable } from '@/components/ui/DataTable'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { useEmployees } from '@/modules/hr/hooks/useEmployees'
import { useShifts } from '@/modules/hr/hooks/useShifts'
import type { ProcessLog } from '@/types/production'
import { useCreateProcessLog } from '../hooks/useProcessLogs'
import type { StepProgress } from '../utils/jobCardProgress'
import { getErrorMessage } from '@/api/client'
import { DateTimeCell } from '@/components/ui/DateTimeCell'
import { usePagedLookup } from '@/hooks/usePagedLookup'

export interface LogProductionModalProps {
  open: boolean
  onClose: () => void
  jobCardId: string
  step?: StepProgress
  logs: ProcessLog[]
  nextProcessName?: string
  outputLocationName?: string
  hasMaterialIssued: boolean
  /** Set when logging a redo: tags the log as this approved Rework review's qty. */
  /** True when logging the redo rather than the first pass. ERP-BE keys the
   *  whole rework behaviour off this; the review id below is a label only. */
  isRework?: boolean
  /** Optional classification tag when the step has exactly one review waiting. */
  reworkReviewId?: string
}

interface LogFormValues {
  logDate: { format: (fmt: string) => string }
  productionQty: number
  rejectedQty?: number
  bypassedQty?: number
  productionMinutes?: number
  downtimeMinutes?: number
  operatorId: string
  shiftId: string
  remark?: string
}

export const LogProductionModal: FC<LogProductionModalProps> = ({
  open,
  onClose,
  jobCardId,
  step,
  logs,
  nextProcessName,
  outputLocationName,
  hasMaterialIssued,
  isRework = false,
  reworkReviewId,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<LogFormValues>()

  const { data: employees, select: employeesSelect } = usePagedLookup(useEmployees)
  const { data: shifts, select: shiftsSelect } = usePagedLookup(useShifts)
  const { mutateAsync: createLog, isPending } = useCreateProcessLog(jobCardId)

  const productionQty = Form.useWatch('productionQty', form) ?? 0
  const rejectedQty = Form.useWatch('rejectedQty', form) ?? 0
  const bypassedQty = Form.useWatch('bypassedQty', form) ?? 0

  const pendingQty = step?.pendingQty ?? 0
  const okQty = Math.max(productionQty - rejectedQty - bypassedQty, 0)
  const overPending = productionQty > pendingQty
  const overSplit = rejectedQty + bypassedQty > productionQty
  const blockedOnMaterial = Boolean(step?.isFirst) && !hasMaterialIssued

  useEffect(() => {
    if (open) {
      form.resetFields()
      form.setFieldsValue({ logDate: dayjs() } as Partial<LogFormValues>)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step?.step.processId])

  // `keepOpen` is "Save & log next": an operator entering a shift's logs keeps
  // the date, shift and operator and only re-types the quantities.
  const handleOk = async (keepOpen = false) => {
    let values: LogFormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    if (!step) return

    if (overSplit) {
      message.error('Rejected + bypassed quantity cannot exceed the production quantity')
      return
    }
    if (overPending) {
      message.error(`Only ${pendingQty} is pending at this process`)
      return
    }

    try {
      await createLog({
        process_id: Number(step.step.processId),
        performed_by_type: 1,
        // No separate "Processed By" picker: the operator is the person who ran
        // the process, and ERP-BE requires a processor on every in-house log.
        processor_employee_id: Number(values.operatorId),
        operator_id: Number(values.operatorId),
        shift_id: Number(values.shiftId),
        // process_logs.log_date is a DATETIME on ERP-BE — send the time too.
        log_date: values.logDate.format('YYYY-MM-DD HH:mm:ss'),
        ok_qty: okQty,
        rejected_qty: values.rejectedQty ?? 0,
        bypassed_qty: values.bypassedQty ?? 0,
        inbound_rework_review_id: reworkReviewId ? Number(reworkReviewId) : undefined,
        is_rework: isRework,
        production_seconds: values.productionMinutes ? values.productionMinutes * 60 : 0,
        downtime_seconds: values.downtimeMinutes ? values.downtimeMinutes * 60 : 0,
        remark: values.remark || undefined,
      })
      message.success(`Logged ${productionQty} at ${step.step.processName}`)
      if (keepOpen) {
        form.resetFields([
          'productionQty',
          'rejectedQty',
          'bypassedQty',
          'productionMinutes',
          'downtimeMinutes',
          'remark',
        ])
      } else {
        onClose()
      }
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const employeeOptions = employees.map(emp => ({ label: emp.fullName, value: emp.id }))
  const stepLogs = logs.filter(entry => entry.processId === step?.step.processId)

  const columns: TableColumnsType<ProcessLog> = [
    {
      title: 'Date & Time',
      dataIndex: 'logDate',
      key: 'logDate',
      width: 150,
      render: (value: string) => <DateTimeCell value={value} />,
    },
    { title: 'OK', dataIndex: 'okQty', key: 'okQty', width: 70 },
    { title: 'Rejected', dataIndex: 'rejectedQty', key: 'rejectedQty', width: 90 },
    { title: 'Operator', dataIndex: 'operatorName', key: 'operatorName' },
    { title: 'Shift', dataIndex: 'shiftName', key: 'shiftName', width: 100 },
  ]

  return (
    <Modal
      title={
        <Space wrap>
          <span>{isRework ? 'Log Rework' : 'Log Production'}</span>
          {step && <Tag color="blue">{step.step.processName}</Tag>}
          <Tag color={pendingQty > 0 ? 'orange' : 'default'}>Pending: {pendingQty}</Tag>
        </Space>
      }
      open={open}
      onCancel={onClose}
      onOk={() => handleOk()}
      okText="Save"
      confirmLoading={isPending}
      okButtonProps={{ disabled: blockedOnMaterial || pendingQty <= 0 }}
      footer={(_, { OkBtn, CancelBtn }) => (
        <>
          <CancelBtn />
          <Button
            loading={isPending}
            disabled={blockedOnMaterial || pendingQty <= 0}
            onClick={() => handleOk(true)}
          >
            Save &amp; log next
          </Button>
          <OkBtn />
        </>
      )}
      width={880}
    >
      {blockedOnMaterial && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Issue material first"
          description="The first process cannot be logged until material has been issued for this job card."
        />
      )}

      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 16 }}>
        This logs work done in-house. Sending this process to a vendor instead? Use the{' '}
        <strong>Outsource</strong> action on this process, then accept it back from Production →
        Outsource once it's returned.
      </Typography.Paragraph>

      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={12} sm={6}>
            <FormField
              label="Date & Time"
              name="logDate"
              fieldType="datetime"
              rules={[{ required: true, message: 'Date is required' }]}
            />
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item
              label="Production Qty"
              name="productionQty"
              rules={[{ required: true, message: 'Production qty is required' }]}
            >
              <InputNumber size="large" min={0} max={pendingQty} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item label="OK Qty">
              <InputNumber
                size="large"
                value={okQty}
                readOnly
                style={{ width: '100%' }}
                variant="filled"
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item label="Rejected Qty" name="rejectedQty">
              <InputNumber size="large" min={0} max={productionQty} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Alert
          type={overPending || overSplit ? 'error' : 'info'}
          style={{ marginBottom: 16 }}
          message={
            overSplit
              ? 'Rejected + bypassed cannot be more than the production quantity'
              : overPending
                ? `Only ${pendingQty} is pending at this process`
                : `${productionQty} produced — ${okQty} OK, ${rejectedQty} rejected`
          }
          description={
            !overPending && !overSplit && okQty > 0 ? (
              step?.isLast ? (
                <span>
                  {okQty} OK will be received into stock at{' '}
                  <strong>{outputLocationName || 'the output location'}</strong>
                </span>
              ) : (
                <span>
                  {okQty} OK can then be moved on to{' '}
                  <strong>{nextProcessName ?? 'the next process'}</strong>
                </span>
              )
            ) : undefined
          }
        />

        <Row gutter={16}>
          <Col xs={12} sm={8}>
            <Form.Item label="Bypassed Qty" name="bypassedQty" tooltip="Qty skipping this process">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item label="Production Time (min)" name="productionMinutes">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item label="Down Time (min)" name="downtimeMinutes">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <FormField
              label="Operator"
              name="operatorId"
              fieldType="select"
              {...employeesSelect}
              options={employeeOptions}
              rules={[{ required: true, message: 'Operator is required' }]}
            />
          </Col>
          <Col xs={24} sm={12}>
            <FormField
              label="Shift"
              name="shiftId"
              fieldType="select"
              {...shiftsSelect}
              options={shifts.map(shift => ({ label: shift.name, value: shift.id }))}
              rules={[{ required: true, message: 'Shift is required' }]}
            />
          </Col>
        </Row>

        <FormField label="Remark" name="remark" fieldType="textarea" />
      </Form>

      {stepLogs.length > 0 && (
        <>
          <Typography.Title level={5}>Entries at this process</Typography.Title>
          <DataTable<ProcessLog>
            columns={columns}
            dataSource={stepLogs}
            rowKey="id"
            pagination={false}
            size="small"
            totalLabel="entries"
          />
        </>
      )}
    </Modal>
  )
}
