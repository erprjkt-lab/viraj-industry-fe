import { Col, Form, Input, InputNumber, Row } from 'antd'
import type { FC } from 'react'

/** Form values the fields below contribute to an invoice drawer's header. */
export interface InvoiceTransportValues {
  vehicleNo?: string
  transportMode?: string
  ewayBillNo?: string
  roundOff?: number | null
}

/** Maps the fields below to ERP-BE's invoice payload keys. */
export function toTransportPayload(values: InvoiceTransportValues) {
  return {
    vehicle_no: values.vehicleNo || null,
    transport_mode: values.transportMode || null,
    eway_bill_no: values.ewayBillNo || null,
    round_off: values.roundOff ?? null,
  }
}

/** Vehicle / transport / e-way bill / round-off — printed on the invoice. */
export const InvoiceTransportFields: FC = () => (
  <Row gutter={16}>
    <Col xs={24} sm={12} md={6}>
      <Form.Item label="Vehicle No" name="vehicleNo">
        <Input maxLength={20} placeholder="e.g. GJ03AB1234" />
      </Form.Item>
    </Col>
    <Col xs={24} sm={12} md={6}>
      <Form.Item label="Transport Mode" name="transportMode">
        <Input maxLength={50} placeholder="e.g. Road" />
      </Form.Item>
    </Col>
    <Col xs={24} sm={12} md={6}>
      <Form.Item label="E-Way Bill No" name="ewayBillNo">
        <Input maxLength={30} />
      </Form.Item>
    </Col>
    <Col xs={24} sm={12} md={6}>
      <Form.Item
        label="Round Off"
        name="roundOff"
        tooltip="Added to the total; use a negative value to round down"
      >
        <InputNumber step={0.01} placeholder="0.00" style={{ width: '100%' }} />
      </Form.Item>
    </Col>
  </Row>
)
