import { SaveOutlined, UploadOutlined } from '@ant-design/icons'
import { Alert, App, Button, Card, Col, Form, Image, Row, Skeleton, Space, Upload } from 'antd'
import type { UploadFile } from 'antd'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormField } from '@/components/ui/FormField'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePermissionStore } from '@/store/permissionStore'
import type { CompanyInfoPayload } from '@/types/api/settings'
import { useCompanyInfo, useUpdateCompanyInfo } from '../hooks/useCompanyInfo'

/** Picks the File back off antd's Upload event, which hands Form a fileList. */
const fileFromEvent = (event: unknown) =>
  Array.isArray(event) ? event : ((event as { fileList?: UploadFile[] })?.fileList ?? [])

const firstFile = (value: unknown) =>
  (value as UploadFile[] | undefined)?.[0]?.originFileObj ?? null

/**
 * The single company record ERP-BE prints into the header and footer of every
 * document PDF. One row, edited in place, so there is no list and no create.
 */
export const CompanyInfo: FC = () => {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  // Not usePagePermission: that resolves a route through the sidebar tree, and
  // ERP-BE ships no menu row for company-info, so it would report no grants at
  // all and lock the page for everyone. The raw permission list is the same
  // source the Dashboard reads for its own tiles.
  // Access comes from the sidebar menu, which ERP-BE re-sends on every load, not
  // the permission list captured at login, which goes stale when grants change.
  const canModify = usePermissionStore(state => state.canModify('company-info'))
  const { data: company, isLoading } = useCompanyInfo()
  const { mutateAsync: save, isPending: saving } = useUpdateCompanyInfo()

  useEffect(() => {
    if (company) form.setFieldsValue(company)
  }, [company, form])

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      const payload: CompanyInfoPayload = {
        name: values.name,
        address_line1: values.addressLine1 ?? '',
        address_line2: values.addressLine2 ?? '',
        city: values.city ?? '',
        state: values.state ?? '',
        pincode: values.pincode ?? '',
        gstin: values.gstin ?? '',
        pan: values.pan ?? '',
        phone: values.phone ?? '',
        email: values.email ?? '',
        website: values.website ?? '',
        // Null when nothing new was picked, and the API drops it, so the stored
        // image survives a save that only changed the address.
        logo: firstFile(values.logo),
        footer_image: firstFile(values.footerImage),
      }
      await save(payload)
      // The uploads have been consumed. Clearing them stops the next save from
      // re-sending the same file, and lets the refreshed preview show through.
      form.setFieldsValue({ logo: undefined, footerImage: undefined })
      message.success('Company info updated')
    } catch (error) {
      // validateFields rejects with the offending fields, which antd has already
      // marked in the form, so there is nothing useful to put in a toast.
      if ((error as { errorFields?: unknown[] }).errorFields) return
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title="Company Info"
        subtitle="Printed as the header and footer of every document PDF"
        breadcrumbs={[{ label: 'Administration' }, { label: 'Company Info' }]}
        actions={
          canModify ? (
            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSubmit}>
              Save Changes
            </Button>
          ) : undefined
        }
      />

      <Card>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : (
          <Form form={form} layout="vertical" disabled={!canModify}>
            <FormSection title="Identity">
              <Row gutter={[12, 0]}>
                <Col xs={24} md={12}>
                  <FormField
                    label="Company Name"
                    name="name"
                    rules={[{ required: true, message: 'Company name is required' }]}
                    placeholder="Virat Foundry & Engineers"
                  />
                </Col>
                <Col xs={24} md={6}>
                  <FormField label="GSTIN" name="gstin" placeholder="24AAAAA0000A1Z5" />
                </Col>
                <Col xs={24} md={6}>
                  <FormField label="PAN" name="pan" placeholder="AAAAA0000A" />
                </Col>
              </Row>
            </FormSection>

            <FormSection title="Address">
              <Row gutter={[12, 0]}>
                <Col xs={24} md={12}>
                  <FormField label="Address Line 1" name="addressLine1" />
                </Col>
                <Col xs={24} md={12}>
                  <FormField label="Address Line 2" name="addressLine2" />
                </Col>
                <Col xs={24} md={8}>
                  <FormField label="City" name="city" />
                </Col>
                <Col xs={24} md={8}>
                  <FormField label="State" name="state" />
                </Col>
                <Col xs={24} md={8}>
                  <FormField label="Pincode" name="pincode" />
                </Col>
              </Row>
            </FormSection>

            <FormSection title="Contact">
              <Row gutter={[12, 0]}>
                <Col xs={24} md={8}>
                  <FormField label="Phone" name="phone" />
                </Col>
                <Col xs={24} md={8}>
                  <FormField
                    label="Email"
                    name="email"
                    rules={[{ type: 'email', message: 'Enter a valid email address' }]}
                  />
                </Col>
                <Col xs={24} md={8}>
                  <FormField label="Website" name="website" placeholder="www.example.com" />
                </Col>
              </Row>
            </FormSection>

            <FormSection
              title="Print Branding"
              description="The logo prints at the top of every document. The footer image sits above the footer line, for a signature, stamp or banner."
            >
              <Row gutter={[12, 0]}>
                <Col xs={24} md={12}>
                  <Form.Item
                    label="Logo"
                    name="logo"
                    valuePropName="fileList"
                    getValueFromEvent={fileFromEvent}
                    extra="JPG or PNG, up to 2 MB. Leave empty to keep the current one."
                  >
                    <Upload beforeUpload={() => false} maxCount={1} accept="image/*">
                      <Button icon={<UploadOutlined />}>Select logo</Button>
                    </Upload>
                  </Form.Item>
                  {company?.logoUrl && (
                    <Space direction="vertical" size={4} style={{ marginBottom: 16 }}>
                      <span style={{ fontSize: 12, opacity: 0.65 }}>Currently printed</span>
                      <Image src={company.logoUrl} alt="Company logo" height={64} />
                    </Space>
                  )}
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    label="Footer Image"
                    name="footerImage"
                    valuePropName="fileList"
                    getValueFromEvent={fileFromEvent}
                    extra="JPG or PNG, up to 2 MB. Leave empty to keep the current one."
                  >
                    <Upload beforeUpload={() => false} maxCount={1} accept="image/*">
                      <Button icon={<UploadOutlined />}>Select footer image</Button>
                    </Upload>
                  </Form.Item>
                  {company?.footerImageUrl && (
                    <Space direction="vertical" size={4} style={{ marginBottom: 16 }}>
                      <span style={{ fontSize: 12, opacity: 0.65 }}>Currently printed</span>
                      <Image src={company.footerImageUrl} alt="Footer image" height={64} />
                    </Space>
                  )}
                </Col>
              </Row>
            </FormSection>

            {!canModify && (
              <Alert type="info" showIcon message="You can view this record but not change it." />
            )}
          </Form>
        )}
      </Card>
    </div>
  )
}
