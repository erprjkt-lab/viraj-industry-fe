import { ArrowLeftOutlined, CheckOutlined, CloseOutlined, EditOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Descriptions, Input, Row, Skeleton, Space, Typography } from 'antd'
import type { FC } from 'react'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useModulePermission } from '@/store/permissionStore'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DataTable } from '@/components/ui/DataTable'
import { SUMMARY_PROPS } from '@/components/erp/detailSummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { PurchaseRequisitionItem } from '@/types/procurement'
import { PurchaseEnquiryFormDrawer } from '../components/PurchaseEnquiryFormDrawer'
import { PurchaseRequisitionFormDrawer } from '../components/PurchaseRequisitionFormDrawer'
import { REQUISITION_STATUS_BADGE, REQUISITION_STATUS_LABELS } from '../constants'
import {
  useApproveRequisition,
  usePurchaseRequisition,
  requisitionDisplayStatus,
  useRejectRequisition,
} from '../hooks/usePurchaseRequisitions'
import { getErrorMessage } from '@/api/client'
import { formatDateTime } from '@/utils/date'

export const PurchaseRequisitionDetail: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const { canModify, canApprove } = usePagePermission()
  const { canWrite: canWriteEnquiries } = useModulePermission('purchase-enquiries')
  const [editOpen, setEditOpen] = useState(false)
  const [createEnquiryOpen, setCreateEnquiryOpen] = useState(false)
  const { data: requisition, isLoading } = usePurchaseRequisition(id)
  const { mutateAsync: approve, isPending: approving } = useApproveRequisition()
  const { mutateAsync: reject, isPending: rejecting } = useRejectRequisition()
  if (!requisition) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/requisitions')}>
          Back to Requisitions
        </Button>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} style={{ marginTop: 24 }} />
        ) : (
          <p style={{ marginTop: 24 }}>Requisition not found.</p>
        )}
      </div>
    )
  }

  const displayStatus = requisitionDisplayStatus(requisition)

  const handleApprove = async () => {
    try {
      await approve(requisition.id)
      message.success('Requisition approved')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handleReject = () => {
    let reason = ''
    modal.confirm({
      title: 'Reject this requisition?',
      content: (
        <Input.TextArea
          placeholder="Reason for rejection"
          rows={3}
          onChange={e => {
            reason = e.target.value
          }}
        />
      ),
      okText: 'Reject',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await reject({ id: requisition.id, reason })
          message.success('Requisition rejected')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }
  const columns = [
    {
      title: 'Item',
      key: 'item',
      render: (_: unknown, r: PurchaseRequisitionItem) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.itemName ?? r.itemId}</div>
          {r.itemDescription && (
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.itemDescription}</div>
          )}
        </div>
      ),
    },
    { title: 'Required Qty', dataIndex: 'requiredQty', key: 'requiredQty' },
    { title: 'UOM', dataIndex: 'uomName', key: 'uomName' },
    { title: 'Pending Qty', dataIndex: 'pendingQty', key: 'pendingQty' },
    {
      title: 'Required Date',
      dataIndex: 'requiredDate',
      key: 'requiredDate',
      render: formatDateTime,
    },
    { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', render: (v: string) => v ?? '—' },
  ]

  return (
    <div>
      <PageHeader
        title={requisition.requisitionNumber}
        subtitle={REQUISITION_STATUS_LABELS[displayStatus]}
        breadcrumbs={[
          { label: 'Purchase', href: '/purchase' },
          { label: 'Requisitions', href: '/purchase/requisitions' },
          { label: requisition.requisitionNumber },
        ]}
        actions={
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/requisitions')}>
              Back
            </Button>
            <PrintButton
              path={`/api/v1/purchase-requisitions/${requisition.id}/pdf`}
              fileName={requisition.requisitionNumber}
            />
            {requisition.status === 'PENDING_APPROVAL' && (
              <>
                {canModify && (
                  <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
                    Edit
                  </Button>
                )}
                {canApprove && (
                  <>
                    <Button
                      danger
                      icon={<CloseOutlined />}
                      loading={rejecting}
                      onClick={handleReject}
                    >
                      Reject
                    </Button>
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      loading={approving}
                      onClick={handleApprove}
                    >
                      Approve
                    </Button>
                  </>
                )}
              </>
            )}
            {displayStatus === 'APPROVED' && canWriteEnquiries && (
              <Button type="primary" onClick={() => setCreateEnquiryOpen(true)}>
                Create Enquiry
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
                  status={REQUISITION_STATUS_BADGE[displayStatus]}
                  label={REQUISITION_STATUS_LABELS[displayStatus]}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Requisition Date">
                {formatDateTime(requisition.requisitionDate)}
              </Descriptions.Item>
              <Descriptions.Item label="Priority">{requisition.priority}</Descriptions.Item>
              <Descriptions.Item label="Department">
                {requisition.departmentName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Created By">{requisition.createdBy}</Descriptions.Item>
              <Descriptions.Item label="Approved By">
                {requisition.approvedBy ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Remarks" span="filled">
                {requisition.remarks ?? '—'}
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
              dataSource={requisition.items}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>

      <PurchaseRequisitionFormDrawer
        open={editOpen}
        requisitionId={requisition.id}
        onClose={() => setEditOpen(false)}
      />

      <PurchaseEnquiryFormDrawer
        open={createEnquiryOpen}
        fromRequisitionId={requisition.id}
        onClose={() => setCreateEnquiryOpen(false)}
      />
    </div>
  )
}
