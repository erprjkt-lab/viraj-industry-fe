import { App, Form, Input, InputNumber, Modal, Select } from 'antd'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { useSearchLookup } from '@/hooks/useSearchLookup'
import { useSalesOrderItems } from '@/modules/sales/hooks/useSalesOrders'
import type { JobCard } from '@/types/production'
import { useReviseJobCardQty } from '../hooks/useJobCards'

export interface EditJobCardQtyModalProps {
  open: boolean
  onClose: () => void
  jobCard: JobCard
  currentQty: number
}

interface EditQtyValues {
  newQty: number
  salesOrderLineId?: string
  reason: string
}

const salesOrderLabel = (orderNumber: string, partyName?: string, qty?: number) =>
  `${orderNumber}${partyName ? ` · ${partyName}` : ''}${qty != null ? ` (Qty: ${qty})` : ''}`

/** Revises a job card's ordered qty and/or the sales order line it's for (add,
 *  change or remove). The qty floor (done + in progress) and the line checks
 *  are ERP-BE's, and their messages are shown as-is. Picking an order moves
 *  the card to that order's customer; undoing the revision puts both back. */
export const EditJobCardQtyModal: FC<EditJobCardQtyModalProps> = ({
  open,
  onClose,
  jobCard,
  currentQty,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<EditQtyValues>()
  const { mutateAsync: revise, isPending } = useReviseJobCardQty(jobCard.id)

  const currentLineId = jobCard.salesOrderLineId
  const currentLabel = jobCard.salesOrderNumber
    ? salesOrderLabel(jobCard.salesOrderNumber, jobCard.partyName, jobCard.salesOrderLineQty)
    : undefined

  // Same list as the create form: confirmed orders for this card's item.
  const lineLookup = useSearchLookup(
    currentLineId && currentLabel ? { [currentLineId]: currentLabel } : {},
  )
  const {
    data: lines,
    meta: linesMeta,
    isFetching: fetchingLines,
  } = useSalesOrderItems({
    itemId: jobCard.itemId,
    status: 'CONFIRMED',
    perPage: lineLookup.perPage,
    search: lineLookup.search,
  })
  const lineOptions = lines.map(line => ({
    label: salesOrderLabel(line.orderNumber, line.partyName, line.qty),
    value: line.id,
  }))

  const pickedLineId = Form.useWatch('salesOrderLineId', form)
  const pickedLine = lines.find(line => line.id === pickedLineId)
  const customerChange =
    pickedLine && pickedLine.partyId !== jobCard.partyId && pickedLine.partyName
      ? `Customer will change to ${pickedLine.partyName}.`
      : undefined

  const handleOk = async () => {
    const values = await form.validateFields()
    const nextLineId = values.salesOrderLineId ?? null
    const salesOrderChanged = nextLineId !== (currentLineId ?? null)
    const qtyChanged = values.newQty !== currentQty

    if (!qtyChanged && !salesOrderChanged) {
      form.setFields([{ name: 'newQty', errors: ['Change the quantity or the sales order'] }])
      return
    }

    try {
      const revision = await revise({
        newQty: values.newQty,
        reason: values.reason,
        ...(salesOrderChanged ? { salesOrderLineId: nextLineId } : {}),
      })

      const changes = [
        qtyChanged ? `quantity ${currentQty} → ${values.newQty}` : undefined,
        salesOrderChanged
          ? `sales order ${jobCard.salesOrderNumber ?? 'none'} → ${
              pickedLine?.orderNumber ?? (nextLineId ? 'new order' : 'none')
            }`
          : undefined,
      ].filter(Boolean)
      message.success(`Job card updated: ${changes.join(', ')}`)
      if (revision.warning) message.warning(revision.warning)
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title="Edit Job Card"
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      okText="Save"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ newQty: currentQty, salesOrderLineId: currentLineId }}
      >
        <Form.Item label="Current Qty">
          <InputNumber value={currentQty} disabled style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          label="New Qty"
          name="newQty"
          rules={[{ required: true, message: 'New qty is required' }]}
        >
          <InputNumber min={0.001} style={{ width: '100%' }} autoFocus />
        </Form.Item>
        <Form.Item label="Current Sales Order">
          <Input value={currentLabel ?? 'None'} disabled />
        </Form.Item>
        <Form.Item
          label="Sales Order"
          name="salesOrderLineId"
          extra={customerChange}
          tooltip="Confirmed sales orders for this item. Clear it to remove the link."
        >
          <Select
            allowClear
            showSearch
            placeholder="No sales order"
            {...lineLookup.select(lineOptions, linesMeta?.total, fetchingLines)}
            options={lineOptions}
            filterOption={false}
          />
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
