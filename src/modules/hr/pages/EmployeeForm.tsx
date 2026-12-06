import { App, Button, Card, Col, Form, Input, Row, Select, Space } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { FormField } from '@/components/ui/FormField'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { useRoles } from '@/hooks/useRoles'
import type { CreateEmployeePayload, UpdateEmployeePayload } from '@/types/api/hr'
import { EMPLOYEE_STATUS_OPTIONS, EMPLOYMENT_TYPE_OPTIONS, GENDER_OPTIONS } from '../constants'
import { useDepartments } from '../hooks/useDepartments'
import { useDesignations } from '../hooks/useDesignations'
import { useCreateEmployee, useEmployee, useUpdateEmployee } from '../hooks/useEmployees'
import { useShifts } from '../hooks/useShifts'
import type { EmployeeExtra } from '../store/hrLocalStore'
import { getErrorMessage } from '@/api/client'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'

const DATE_FORMAT = 'YYYY-MM-DD'

export const EmployeeForm: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const isEdit = !!id
  // Creating needs `write` on this module, saving an existing record `modify`.
  const { canWrite, canModify } = usePagePermission()
  const canSave = isEdit ? canModify : canWrite

  const { data: employee } = useEmployee(id)
  const { data: departments, select: departmentsSelect } = usePagedLookup(useDepartments, {
    saved: savedLabels([[employee?.departmentId, employee?.departmentName]]),
  })
  const { data: designations, select: designationsSelect } = usePagedLookup(useDesignations, {
    saved: savedLabels([[employee?.designationId, employee?.designationName]]),
  })
  const { data: shifts, select: shiftsSelect } = usePagedLookup(useShifts, {
    saved: savedLabels([[employee?.shiftId, employee?.shiftName]]),
  })
  const { data: roles, select: rolesSelect } = usePagedLookup(useRoles)
  const { mutateAsync: createEmployee, isPending: creating } = useCreateEmployee()
  const { mutateAsync: updateEmployee, isPending: updating } = useUpdateEmployee()

  const departmentId = Form.useWatch('departmentId', form)

  useEffect(() => {
    if (isEdit && employee) {
      form.setFieldsValue({
        employeeCode: employee.employeeId,
        fullName: employee.fullName,
        email: employee.email,
        phone: employee.phone,
        gender: employee.gender,
        dateOfBirth: employee.dateOfBirth ? dayjs(employee.dateOfBirth, DATE_FORMAT) : undefined,
        departmentId: employee.departmentId ?? undefined,
        designationId: employee.designationId ?? undefined,
        shiftId: employee.shiftId ?? undefined,
        employmentType: employee.employmentType,
        joinDate: employee.joinDate ? dayjs(employee.joinDate, DATE_FORMAT) : undefined,
        status: employee.status ?? 'active',
        role: employee.role,
        salary: employee.salary,
        location: employee.location,
      })
    }
    // employee is a freshly-composed object on every render (useEmployees
    // maps over the query data each call), so depending on it directly
    // would re-run this effect — and stomp in-progress edits — on every
    // keystroke. Depend on the stable id instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, employee?.id, form])

  const departmentOptions = departments.map(d => ({ label: d.name, value: d.id }))
  const designationOptions = designations
    .filter(d => !departmentId || d.departmentId === departmentId)
    .map(d => ({ label: d.title, value: d.id }))
  const shiftOptions = shifts.map(s => ({ label: s.name, value: s.id }))
  const roleOptions = roles.map(r => ({ label: r.name, value: r.name }))

  const handleFinish = async (values: Record<string, unknown>) => {
    const role = values.role as string | undefined
    const password = values.password as string | undefined

    const basePayload: UpdateEmployeePayload = {
      name: values.fullName as string,
      email: values.email as string,
      phone_number: values.phone as string,
      gender: (values.gender as UpdateEmployeePayload['gender']) ?? null,
      date_of_birth: values.dateOfBirth
        ? (values.dateOfBirth as dayjs.Dayjs).format(DATE_FORMAT)
        : null,
      department_id: values.departmentId ? Number(values.departmentId) : null,
      designation_id: values.designationId ? Number(values.designationId) : null,
      shift_id: values.shiftId ? Number(values.shiftId) : null,
      joining_date: values.joinDate ? (values.joinDate as dayjs.Dayjs).format(DATE_FORMAT) : null,
      employee_type: (values.employmentType as string | undefined) ?? null,
      status: (values.status as string | undefined) ?? null,
      role: role ?? null,
    }

    const extra: EmployeeExtra = {
      salary: values.salary as number | undefined,
      currency: 'INR',
      location: values.location as string | undefined,
    }

    try {
      if (isEdit && employee) {
        const payload: UpdateEmployeePayload = { ...basePayload }
        if (password) payload.password = password
        await updateEmployee({ id: Number(employee.id), payload, extra })
      } else {
        const payload: CreateEmployeePayload = {
          ...basePayload,
          email: values.email as string,
          password: password as string,
        }
        await createEmployee({ payload, extra })
      }
      message.success(`Employee ${isEdit ? 'updated' : 'created'} successfully`)
      navigate('/hr/employees')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Employee' : 'Add Employee'}
        breadcrumbs={[
          { label: 'HR', href: '/hr' },
          { label: 'Employees', href: '/hr/employees' },
          { label: isEdit ? 'Edit' : 'New' },
        ]}
        actions={
          <Space>
            <Button onClick={() => navigate('/hr/employees')}>Cancel</Button>
            {canSave && (
              <Button type="primary" loading={creating || updating} onClick={() => form.submit()}>
                {isEdit ? 'Update' : 'Save'} Employee
              </Button>
            )}
          </Space>
        }
      />

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          initialValues={{ joinDate: dayjs() }}
        >
          <FormSection title="Personal Information">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Employee Name"
                  name="fullName"
                  placeholder="Full name"
                  rules={[{ required: true, message: 'Employee name is required' }]}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Mobile Number"
                  name="phone"
                  placeholder="+91 9000000000"
                  rules={[{ required: true, message: 'Mobile number is required' }]}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Email"
                  name="email"
                  placeholder="employee@company.com"
                  rules={[{ required: true, type: 'email', message: 'Valid email required' }]}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Gender"
                  name="gender"
                  fieldType="select"
                  options={GENDER_OPTIONS}
                  placeholder="Select gender"
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField label="Date of Birth" name="dateOfBirth" fieldType="date" />
              </Col>
            </Row>
          </FormSection>

          <FormSection title="Employment Information">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <FormField label="Department" name="departmentId">
                  <Select
                    placeholder="Select department"
                    {...departmentsSelect}
                    options={departmentOptions}
                    allowClear
                    showSearch
                    filterOption={(input, option) =>
                      String(option?.label ?? '')
                        .toLowerCase()
                        .includes(input.toLowerCase())
                    }
                    onChange={() => form.setFieldValue('designationId', undefined)}
                  />
                </FormField>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Designation"
                  name="designationId"
                  fieldType="select"
                  placeholder="Select designation"
                  {...designationsSelect}
                  options={designationOptions}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Shift"
                  name="shiftId"
                  fieldType="select"
                  placeholder="Select shift"
                  {...shiftsSelect}
                  options={shiftOptions}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Employment Type"
                  name="employmentType"
                  fieldType="select"
                  placeholder="Select type"
                  options={EMPLOYMENT_TYPE_OPTIONS}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Role"
                  name="role"
                  fieldType="select"
                  placeholder="Select role"
                  {...rolesSelect}
                  options={roleOptions}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField label="Join Date" name="joinDate" fieldType="date" />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label="Status"
                  name="status"
                  fieldType="select"
                  options={EMPLOYEE_STATUS_OPTIONS}
                  initialValue="active"
                />
              </Col>
            </Row>
          </FormSection>

          <FormSection title="Compensation & Account">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <FormField label="Salary (INR)" name="salary" fieldType="number" placeholder="0" />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <FormField label="Location" name="location" placeholder="City / Office" />
              </Col>
              {isEdit && (
                <Col xs={24} sm={12} md={8}>
                  <FormField label="Employee Code" name="employeeCode" disabled />
                </Col>
              )}
              <Col xs={24} sm={12} md={8}>
                <FormField
                  label={isEdit ? 'New Password (leave blank to keep current)' : 'Password'}
                  name="password"
                  placeholder={isEdit ? 'Leave blank to keep current password' : 'Set a password'}
                  rules={
                    isEdit
                      ? [{ min: 6, message: 'Minimum 6 characters' }]
                      : [{ required: true, min: 6, message: 'Minimum 6 characters' }]
                  }
                >
                  <Input.Password />
                </FormField>
              </Col>
            </Row>
          </FormSection>
        </Form>
      </Card>
    </div>
  )
}
