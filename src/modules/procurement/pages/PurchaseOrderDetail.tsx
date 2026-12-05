import { ArrowLeftOutlined, CheckOutlined, EditOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Descriptions, Row, Skeleton, Space, Typography } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { SUMMARY_PROPS } from '@/components/erp/detailSummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { PurchaseOrderItem } from '@/types/procurement'
import { PurchaseOrderFormDrawer } from '../components/PurchaseOrderFormDrawer'
import { PO_STATUS_BADGE, PO_STATUS_LABELS } from '../constants'
import { useApprovePurchaseOrder, usePurchaseOrder } from '../hooks/usePurchaseOrders'
import { formatDateTime } from '@/utils/date'

export const PurchaseOrderDetail: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [editOpen, setEditOpen] = useState(false)
  const { data: order, isLoading } = usePurchaseOrder(id)
  const { message } = App.useApp()
  const { canModify, canApprove } = usePagePermission()
  const { mutateAsync: approveOrder, isPending: approving } = useApprovePurchaseOrder()

  const handleApprove = async () => {
    if (!id) return
    try {
      await approveOrder(id)
      message.success('Purchase order approved')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  if (!order) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/orders')}>
          Back to Purchase Orders
        </Button>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} style={{ marginTop: 24 }} />
        ) : (
          <p style={{ marginTop: 24 }}>Purchase order not found.</p>
        )}
      </div>
    )
  }

  const columns = [
    {
      title: 'Item',
      key: 'item',
      render: (_: unknown, r: PurchaseOrderItem) => r.itemName ?? r.itemId,
    },
    { title: 'Ordered Qty', dataIndex: 'orderedQty', key: 'orderedQty' },
    { title: 'UOM', dataIndex: 'uomName', key: 'uomName' },
    { title: 'Rate', dataIndex: 'rate', key: 'rate' },
    { title: 'Discount %', dataIndex: 'discountPercent', key: 'discountPercent' },
    { title: 'Tax %', dataIndex: 'taxPercent', key: 'taxPercent' },
    { title: 'Line Total', dataIndex: 'lineTotal', key: 'lineTotal' },
    {
      title: 'Delivery Date',
      dataIndex: 'deliveryDate',
      key: 'deliveryDate',
      render: formatDateTime,
    },
  ]

  return (
    <div>
      <PageHeader
        title={order.poNumber}
        subtitle={PO_STATUS_LABELS[order.status]}
        breadcrumbs={[
          { label: 'Purchase', href: '/purchase' },
          { label: 'Purchase Order', href: '/purchase/orders' },
          { label: order.poNumber },
        ]}
        actions={
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/orders')}>
              Back
            </Button>
            <PrintButton
              path={`/api/v1/purchase-orders/${order.id}/pdf`}
              fileName={order.poNumber}
            />
            {order.status === 'PENDING_APPROVAL' && (
              <>
                {canModify && (
                  <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
                    Edit
                  </Button>
                )}
                {canApprove && (
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={approving}
                    onClick={handleApprove}
                  >
                    Approve
                  </Button>
                )}
              </>
            )}
            {order.purchaseEnquiryId && (
              <Button onClick={() => navigate(`/purchase/enquiries/${order.purchaseEnquiryId}`)}>
                View Source Enquiry
              </Button>
            )}
          </Space>
        }
      />

      <Row gutter={[12, 12]}>
        <Col span={24}>
          <Card>
            <Descriptions {...SUMMARY_PROPS}>
              <Descriptions.Item label="Status">
                <StatusBadge
                  status={PO_STATUS_BADGE[order.status]}
                  label={PO_STATUS_LABELS[order.status]}
                />
              </Descriptions.Item>
              <Descriptions.Item label="PO Date">{formatDateTime(order.poDate)}</Descriptions.Item>
              <Descriptions.Item label="Supplier">
                {order.supplierName ?? order.supplierId}
              </Descriptions.Item>
              {/* ERP-BE's PurchaseOrderResource sends purchase_enquiry_id but not the
                  enquiry number, so this says where the order came from and the
                  "View Source Enquiry" button opens it. */}
              <Descriptions.Item label="Source">
                {order.purchaseEnquiryId ? 'From Enquiry' : 'Direct'}
              </Descriptions.Item>
              <Descriptions.Item label="Created By">{order.createdBy}</Descriptions.Item>
              <Descriptions.Item label="Payment Terms">
                {order.paymentTerms ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Delivery Terms">
                {order.deliveryTerms ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Remarks">{order.remarks ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Taxable Amount">
                {order.taxableAmount.toFixed(2)}
              </Descriptions.Item>
              <Descriptions.Item label="Tax Amount">{order.taxAmount.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="Net Amount">
                <Typography.Text strong>{order.netAmount.toFixed(2)}</Typography.Text>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col span={24}>
          <Card
            title={
              <Typography.Title level={5} style={{ margin: 0 }}>
                Items
              </Typography.Title>
            }
          >
            <DataTable
              columns={columns}
              dataSource={order.items}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>

      <PurchaseOrderFormDrawer
        open={editOpen}
        orderId={order.id}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}
