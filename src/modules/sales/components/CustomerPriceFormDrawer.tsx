import { App, DatePicker, Form, Input, InputNumber, Select } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { deferMount } from '@/components/ui/deferMount'
import { savedItemLabels, savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useProcurementItems } from '@/modules/procurement/hooks/useProcurementItems'
import type { CustomerItemPrice } from '@/types/sales'
import { DATE, formatDateTime } from '@/utils/date'
import {
  useLatestCustomerItemPrice,
  useSaveCustomerItemPrice,
} from '../hooks/useCustomerItemPrices'
import { useSalesCustomers } from '../hooks/useSalesCustomers'

interface FormValues {
  partyId: string
  itemId: string
  rate: number
  effectiveFrom: Dayjs
  remark?: string
}

export interface CustomerPriceFormDrawerProps {
  open: boolean
  /** Omit to add a new price; pass one to correct it. */
  price?: CustomerItemPrice
  onClose: () => void
}

const CustomerPriceFormDrawerInner: FC<CustomerPriceFormDrawerProps> = ({
  open,
  price,
  onClose,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: save, isPending } = useSaveCustomerItemPrice()
  const { data: customers, select: customersSelect } = usePagedLookup(useSalesCustomers, {
    saved: savedLabels([[price?.partyId, price?.partyName]]),
  })
  const { data: items, select: itemsSelect } = useProcurementItems(
    false,
    true,
    undefined,
    savedItemLabels(price ? [price] : []),
  )

  const partyId = Form.useWatch('partyId', form)
  const itemId = Form.useWatch('itemId', form)
  const { data: latest, isSuccess } = useLatestCustomerItemPrice(
    price ? undefined : partyId,
    price ? undefined : itemId,
  )
  const rateHint = latest
    ? `${latest.status === 'upcoming' ? 'Upcoming' : 'Current'} rate: ₹${latest.rate} from ${formatDateTime(latest.effectiveFrom)}`
    : isSuccess
      ? 'No price yet for this customer and item'
      : undefined

  useEffect(() => {
    if (!open) return
    if (price) {
      form.setFieldsValue({
        partyId: price.partyId,
        itemId: price.itemId,
        rate: price.rate,
        effectiveFrom: dayjs(price.effectiveFrom),
        remark: price.remark,
      })
    } else {
      form.setFieldsValue({ effectiveFrom: dayjs() })
    }
  }, [open, price, form])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    let values: FormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    try {
      await save({
        id: price?.id,
        payload: {
          party_id: Number(values.partyId),
          item_id: Number(values.itemId),
          rate: values.rate,
          effective_from: values.effectiveFrom.format('YYYY-MM-DD'),
          remark: values.remark?.trim() || null,
        },
      })
      message.success(price ? 'Price updated' : 'Price added')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title={price ? 'Edit Price' : 'Add Price'}
      open={open}
      width={480}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText={price ? 'Update Price' : 'Save Price'}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          label="Customer"
          name="partyId"
          rules={[{ required: true, message: 'Customer is required' }]}
        >
          <Select
            showSearch
            disabled={!!price}
            placeholder="Select customer"
            optionFilterProp="label"
            {...customersSelect}
            options={customers.map(c => ({ label: c.name, value: c.id }))}
          />
        </Form.Item>
        <Form.Item
          label="Item"
          name="itemId"
          rules={[{ required: true, message: 'Item is required' }]}
        >
          <Select
            showSearch
            disabled={!!price}
            placeholder="Select item"
            optionFilterProp="label"
            {...itemsSelect}
            options={items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))}
          />
        </Form.Item>
        <Form.Item
          label="Rate (₹)"
          name="rate"
          extra={rateHint}
          rules={[
            { required: true, message: 'Rate is required' },
            { type: 'number', min: 0.0001, message: 'Rate must be more than 0' },
          ]}
        >
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          label="Effective From"
          name="effectiveFrom"
          rules={[
            { required: true, message: 'Date is required' },
            {
              validator: (_, value?: Dayjs) =>
                value && latest && !value.isAfter(dayjs(latest.effectiveFrom), 'day')
                  ? Promise.reject(
                      new Error(
                        `Must be after ${formatDateTime(latest.effectiveFrom)}, when the last price starts`,
                      ),
                    )
                  : Promise.resolve(),
            },
          ]}
        >
          <DatePicker format={DATE} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item label="Remark" name="remark">
          <Input.TextArea rows={2} maxLength={255} placeholder="Optional" />
        </Form.Item>
      </Form>
    </FormDrawer>
  )
}

export const CustomerPriceFormDrawer = deferMount(CustomerPriceFormDrawerInner)
