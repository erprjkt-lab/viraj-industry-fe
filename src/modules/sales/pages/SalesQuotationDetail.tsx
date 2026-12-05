import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  FileDoneOutlined,
} from '@ant-design/icons'
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Input,
  Row,
  Skeleton,
  Space,
  Tag,
  Typography,
} from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useModulePermission } from '@/store/permissionStore'
import { DataTable } from '@/components/ui/DataTable'
import { SUMMARY_PROPS } from '@/components/erp/detailSummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { SalesQuotationItem } from '@/types/sales'
import { SalesQuotationFormDrawer } from '../components/SalesQuotationFormDrawer'
import { QUOTATION_STATUS_BADGE, QUOTATION_STATUS_LABELS } from '../constants'
import { useCreateSalesOrderFromQuotation } from '../hooks/useSalesOrders'
import {
  useDeleteSalesQuotation,
  useSalesQuotation,
  useSalesQuotationAction,
} from '../hooks/useSalesQuotations'
import { getErrorMessage } from '@/api/client'
import { formatDateTime } from '@/utils/date'

const ITEM_COLUMNS: TableColumnsType<SalesQuotationItem> = [
  {
    title: 'Item',
    key: 'item',
    render: (_, r) => (r.itemCode ? `${r.itemCode} — ${r.itemName}` : (r.itemName ?? r.itemId)),
  },
  { title: 'Qty', dataIndex: 'qty', key: 'qty', width: 80 },
  { title: 'UOM', dataIndex: 'uomName', key: 'uomName', width: 80, render: v => v ?? '—' },
  { title: 'Rate', dataIndex: 'rate', key: 'rate', width: 90 },
  { title: 'Tool', dataIndex: 'toolCost', key: 'toolCost', width: 80 },
  { title: 'Gauge', dataIndex: 'gaugeCost', key: 'gaugeCost', width: 80 },
  { title: 'Sample', dataIndex: 'sampleCost', key: 'sampleCost', width: 80 },
  { title: 'Disc %', dataIndex: 'discountPercent', key: 'discountPercent', width: 80 },
  { title: 'Tax %', dataIndex: 'taxPercent', key: 'taxPercent', width: 80 },
  {
    title: 'Line Total',
    dataIndex: 'lineTotal',
    key: 'lineTotal',
    width: 110,
    render: (value: number) => value.toFixed(2),
  },
  {
    title: 'Delivery',
    dataIndex: 'deliveryTime',
    key: 'deliveryTime',
    width: 110,
    render: v => v || '—',
  },
]

export const SalesQuotationDetail: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const { canModify, canDelete, canApprove } = usePagePermission()
  const { canWrite: canWriteOrders } = useModulePermission('sales-orders')
  const { data: quotation, isLoading } = useSalesQuotation(id)
  const { mutateAsync: runAction, isPending: actionPending } = useSalesQuotationAction()
  const { mutateAsync: createOrder, isPending: creatingOrder } = useCreateSalesOrderFromQuotation()
  const { mutateAsync: removeQuotation, isPending: deleting } = useDeleteSalesQuotation()
  const rejectReason = useRef('')
  const [editOpen, setEditOpen] = useState(false)

  if (!quotation) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/sales/quotations')}>
          Back to Quotations
        </Button>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} style={{ marginTop: 24 }} />
        ) : (
          <p style={{ marginTop: 24 }}>Quotation not found.</p>
        )}
      </div>
    )
  }

  const isSent = quotation.status === 'SENT'
  const isAccepted = quotation.status === 'ACCEPTED'
  // Backend blocks edits once a quotation is accepted, rejected or revised.
  const isLocked = ['ACCEPTED', 'REJECTED', 'REVISED'].includes(quotation.status)

  const handle = async (action: 'accept' | 'revise', successMessage: string) => {
    try {
      const result = await runAction({ id: quotation.id, action })
      message.success(successMessage)
      // A revision is a brand-new quotation row — follow the user to it.
      if (action === 'revise' && result) navigate(`/sales/quotations/${result.id}`)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handleReject = () => {
    rejectReason.current = ''
    modal.confirm({
      title: 'Reject this quotation?',
      content: (
        <Input.TextArea
          rows={3}
          placeholder="Reason (optional)"
          onChange={e => {
            rejectReason.current = e.target.value
          }}
        />
      ),
      okText: 'Reject',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await runAction({
            id: quotation.id,
            action: 'reject',
            reason: rejectReason.current || null,
          })
          message.success('Quotation rejected')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleCreateOrder = async () => {
    try {
      const order = await createOrder({ quotationId: quotation.id, payload: {} })
      message.success(`Sales order ${order.orderNumber} created`)
      navigate(`/sales/orders/${order.id}`)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handleDelete = () => {
    modal.confirm({
      title: `Delete ${quotation.quotationNumber}?`,
      content: 'This permanently removes the quotation and its items.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await removeQuotation(quotation.id)
          message.success('Quotation deleted')
          navigate('/sales/quotations')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  return (
    <div>
      <PageHeader
        title={quotation.quotationNumber}
        subtitle={QUOTATION_STATUS_LABELS[quotation.status]}
        breadcrumbs={[
          { label: 'Sales' },
          { label: 'Quotation', href: '/sales/quotations' },
          { label: quotation.quotationNumber },
        ]}
        actions={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/sales/quotations')}>
              Back
            </Button>
            <PrintButton
              path={`/api/v1/sales-quotations/${quotation.id}/pdf`}
              fileName={quotation.quotationNumber}
            />
            {canModify && (
              <Button icon={<EditOutlined />} disabled={isLocked} onClick={() => setEditOpen(true)}>
                Edit
              </Button>
            )}
            {canApprove && (
              <>
                <Button
                  icon={<CheckOutlined />}
                  type={isSent ? 'primary' : 'default'}
                  disabled={!isSent}
                  loading={actionPending}
                  onClick={() => handle('accept', 'Quotation accepted')}
                >
                  Accept
                </Button>
                <Button icon={<CloseOutlined />} danger disabled={!isSent} onClick={handleReject}>
                  Reject
                </Button>
              </>
            )}
            {/* Revise is switched off for now by request; flip `disabled` back to
                `isAccepted || quotation.status === 'REVISED'` to restore it. */}
            {canModify && (
              <Button
                disabled
                loading={actionPending}
                onClick={() => handle('revise', 'Revision created')}
              >
                Revise
              </Button>
            )}
            {/* Backend only permits deletion while the quotation is still Sent. */}
            {canDelete && (
              <Button
                danger
                icon={<DeleteOutlined />}
                disabled={!isSent}
                loading={deleting}
                onClick={handleDelete}
              >
                Delete
              </Button>
            )}
            {/* The backend allows only one order per quotation and rejects a
                second attempt with a clear message; there's no endpoint to look
                up an existing order by quotation id, so we surface that error
                rather than guessing from a paginated list. */}
            {canWriteOrders && (
              <Button
                icon={<FileDoneOutlined />}
                type={isAccepted ? 'primary' : 'default'}
                disabled={!isAccepted}
                loading={creatingOrder}
                onClick={handleCreateOrder}
              >
                Create Sales Order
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
                  status={QUOTATION_STATUS_BADGE[quotation.status]}
                  label={QUOTATION_STATUS_LABELS[quotation.status]}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Quotation Date">
                {formatDateTime(quotation.quotationDate)}
              </Descriptions.Item>
              <Descriptions.Item label="Valid Until">
                {quotation.validUntil || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Customer">
                {quotation.partyName ?? quotation.partyId}
              </Descriptions.Item>
              <Descriptions.Item label="Revision">
                {quotation.revisionNo > 0 ? <Tag color="blue">R{quotation.revisionNo}</Tag> : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Source">
                {quotation.salesEnquiryId ? (
                  <Button
                    type="link"
                    style={{ padding: 0 }}
                    onClick={() => navigate(`/sales/enquiries/${quotation.salesEnquiryId}`)}
                  >
                    View Enquiry
                  </Button>
                ) : (
                  'Direct'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="GSTIN">{quotation.gstin || '—'}</Descriptions.Item>
              <Descriptions.Item label="State Code">
                {quotation.partyStateCode || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Net Amount">
                <Typography.Text strong>{quotation.netAmount.toFixed(2)}</Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="Remarks" span="filled">
                {quotation.remarks || '—'}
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
            <DataTable<SalesQuotationItem>
              columns={ITEM_COLUMNS}
              dataSource={quotation.items}
              rowKey="id"
              pagination={false}
              size="small"
              totalLabel="items"
            />
          </Card>
        </Col>
      </Row>

      <SalesQuotationFormDrawer
        open={editOpen}
        quotationId={quotation.id}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}
