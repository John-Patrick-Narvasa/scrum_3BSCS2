-- =====================================================================
-- 021_rls_soft_delete_with_check.sql
-- Ensure UPDATE policies explicitly allow soft-delete (is_deleted = true)
-- for active users holding *_EDIT or *_DEL rights, without requiring
-- admin/superadmin role.
-- =====================================================================

DROP POLICY IF EXISTS cust_update ON public.customer;
CREATE POLICY cust_update ON public.customer
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('CUST_EDIT') OR has_right('CUST_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('CUST_EDIT') OR has_right('CUST_DEL')));

DROP POLICY IF EXISTS prod_update ON public.product;
CREATE POLICY prod_update ON public.product
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('PROD_EDIT') OR has_right('PROD_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('PROD_EDIT') OR has_right('PROD_DEL')));

DROP POLICY IF EXISTS price_update ON public.pricehist;
CREATE POLICY price_update ON public.pricehist
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('PRICE_EDIT') OR has_right('PRICE_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('PRICE_EDIT') OR has_right('PRICE_DEL')));

DROP POLICY IF EXISTS emp_update ON public.employee;
CREATE POLICY emp_update ON public.employee
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('EMP_EDIT') OR has_right('EMP_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('EMP_EDIT') OR has_right('EMP_DEL')));

DROP POLICY IF EXISTS dept_update ON public.department;
CREATE POLICY dept_update ON public.department
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('DEPT_EDIT') OR has_right('DEPT_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('DEPT_EDIT') OR has_right('DEPT_DEL')));

DROP POLICY IF EXISTS job_update ON public.job;
CREATE POLICY job_update ON public.job
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('JOB_EDIT') OR has_right('JOB_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('JOB_EDIT') OR has_right('JOB_DEL')));

DROP POLICY IF EXISTS jhist_update ON public.jobhistory;
CREATE POLICY jhist_update ON public.jobhistory
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('JHIST_EDIT') OR has_right('JHIST_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('JHIST_EDIT') OR has_right('JHIST_DEL')));

DROP POLICY IF EXISTS sale_update ON public.sales;
CREATE POLICY sale_update ON public.sales
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('SALE_EDIT') OR has_right('SALE_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('SALE_EDIT') OR has_right('SALE_DEL')));

DROP POLICY IF EXISTS sdtl_update ON public.salesdetail;
CREATE POLICY sdtl_update ON public.salesdetail
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('SDTL_EDIT') OR has_right('SDTL_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('SDTL_EDIT') OR has_right('SDTL_DEL')));

DROP POLICY IF EXISTS pay_update ON public.payment;
CREATE POLICY pay_update ON public.payment
  FOR UPDATE
  USING (is_active() AND (is_admin() OR has_right('PAY_EDIT') OR has_right('PAY_DEL')))
  WITH CHECK (is_active() AND (is_admin() OR has_right('PAY_EDIT') OR has_right('PAY_DEL')));
