Lacking implementation methods and typing errors and updates

auth schema (set password schema)
admin schema (Set User Role Schema (userId, role: Superadmin | Admin | User), Audit Log Query Schema (table?, action?, executedBy?, dateFrom?, dateTo?, cursor, limit))

auth service (revoke user session, send password reset email. and is the authenticateUserCredentials is the signin withgoogle and login user method?)
admin service (get audit logs, p_target_user_id
)

auth actions (resetPasswordAction, setPasswordAction(or it same as the implemented updatePasswordAction), handleGoogleCallbackAction, getSessionAction)
admin actions ((missing   setUserBlockStatusSchema, setUserRoleSchema from admin schema), )

and also the API integration for the front end with just simple inputs to test authentication

and already added the redirect and site urls and also also conect oauth google with the client id and client secret set up and also the smtp with the 16 character google app password in it
---

should we need testing from postman or just the browser now instead








---

now im always being redirected to the dashboard, maybe because I registered an account and logged in to it cant find a way out to test it again and log out. and using localhost is a bit hassle when connecting using google account cuz it redirects to the default network host, so is it safe to deploy it first to vercel (if yes, make a specific step by step guide on what to click and input)

---

For later

now we need to confirm real email users, and for register account (should determine if the email has already existed), for inputting passwords we can show the password, no using  of mock accounts anymore except for the permitted test ones and also the unpermitted test  ones (to test the integrity), reset link also has a limit and should be changed into reset code to be inputted, and also encrypt the passwords as well including that it should also not show up in the terminal for security


---

Feedback for backend Sprinting (by subsystems) [encountered errors, updates and confusions]

ALL (actions and pages)
"const role = ctx?.profile?.role" seem to have a type error (Property 'role' does not exist on type 'SelectQueryError<"column 'username' does not exist on 'app_user'.">'.ts(2339)) ((cust, hr, prod, payment, sales)  services ,actions and its pages)
- soft delete and restore wasnt implemented on schema but it was on services and actions[in custm, hr, prod, sales](is this intentional?) (why? does it not need, I need clarification)
- why is "const optionalDateString" and "export const _keyschema" implemented whats its purpose
hr and cust 
- no revalidate routes in hr and cust in actions is it intentional
- and also additionally only the superadmin can view the audit logs by default


hr subsystem:
    hr services

    hr actions
    - has an assert admin or super admin and revalidate hr routes (for what? does cust have to have or only exclusive for hr subsystem?)
    - added getemployeetimelineaction


product subsystem
    product schema
        - pricehistorykeyschema
    product service
        -   const { error } = await supabase.rpc('add_price', {
    p_prodcode: input.prodCode,
    p_effdate: input.effDate,
    p_unitprice: input.unitPrice,
  })
        - Error: Argument of type '"add_price"' is not assignable to parameter of type '"approve_user" | "audit_stamp" | "audit_user" | "create_sale" | "get_my_access" | "get_price_as_of" | "has_right" | "is_active" | "is_admin" | "is_superadmin" | "next_custno" | ... 7 more ... | "update_sale_line"'.
        - Object literal may only specify known properties, and 'p_date' does not exist in type '{ p_as_of_date: string; p_prodcode: string; }'.ts(2353)

    product 
    - added getpriceasofdateaction

payment subsystem
    payment schema

    payment service
        -   const { error } = await supabase.rpc('update_payment', {
    p_orno: input.orNo,
    p_paydate: input.payDate,
    p_amount: input.amount,
    p_paymode: input.payMode,
    p_chkno: input.payMode === 'CHECK' ? input.chkNo : null,
  })
        -   const openBalance = Number(saleBalance.balance ?? 0)
        - Error: Argument of type '"update_payment"' is not assignable to parameter of type '"approve_user" | "audit_stamp" | "audit_user" | "create_sale" | "get_my_access" | "get_price_as_of" | "has_right" | "is_active" | "is_admin" | "is_superadmin" | "next_custno" | ... 7 more ... | "update_sale_line"'.
        - Error: Property 'balance' does not exist on type '{ custno: string; empno: string; is_deleted: boolean; open_balance: number; paid_amount: number; salesdate: string; stamp: string; total_amount: number; transno: string; }'.

    paymentproduct actions
    - added getSaleBalanceAction

sales subsystem
    sales schema

    sales service
        -   const balanceMap = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  if (transNos.length > 0) {
    const { data: balances, error: balErr } = await supabase
      .from('v_sale_balance')
      .select('transno, sale_total, paid_total, balance')
      .in('transno', transNos)

    if (balErr) throw new Error(balErr.message)
    for (const b of balances ?? []) {
      balanceMap.set(b.transno, {
        sale_total: Number(b.sale_total ?? 0),
        paid_total: Number(b.paid_total ?? 0),
        balance: Number(b.balance ?? 0),
      })
    }
  }
        -   const priceViewMap = new Map<string, { unitprice: number; line_total: number }>()
  for (const vl of viewLines ?? []) {
    priceViewMap.set(vl.prodcode, {
      unitprice: Number(vl.unitprice ?? 0),
      line_total: Number(vl.line_total ?? 0),
    })
  }
        -   return {
    ...saleRes.data,
    sale_total: Number(balRes.data?.sale_total ?? 0),
    paid_total: Number(balRes.data?.paid_total ?? 0),
    balance: Number(balRes.data?.balance ?? 0),
  }
        -   const { data: effPrice, error: priceErr } = await supabase.rpc('get_price_as_of', {
    p_prodcode: input.prodCode,
    p_date: sale.salesdate,
  })
        -   const { error } = await supabase.rpc('delete_sale_line', {
    p_transno: key.transNo,
    p_prodcode: key.prodCode,
  })
        - 
        - Error: Property 'transno' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'sale_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'paid_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'balance' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Object literal may only specify known properties, and 'p_date' does not exist in type '{ p_as_of_date: string; p_prodcode: string; }'.
        - Error: Object literal may only specify known properties, and 'p_qty' does not exist in type '{ p_prodcode: string; p_quantity: number; p_transno: string; }'.
        - Error: Argument of type '"delete_sale_line"' is not assignable to parameter of type '"approve_user" | "audit_stamp" | "audit_user" | "create_sale" | "get_my_access" | "get_price_as_of" | "has_right" | "is_active" | "is_admin" | "is_superadmin" | "next_custno" | ... 7 more ... | "update_sale_line"'.
    sales actions

    new orders page
        - Error: Type 'SelectQueryError<"column 'payterms' does not exist on 'customer'.">[]' is not assignable to type '{ custno: string; custname: string; payterms: string; }[]'.
        Type '{ error: true; } & String' is missing the following properties from type '{ custno: string; custname: string; payterms: string; }': custno, custname, payterms
        NewOrderForm.tsx(8, 3): The expected type comes from property 'customers' which is declared here on type 'IntrinsicAttributes & Props'
    orders page
        - 

reports subsystem
    reports schema

    reports service
        -   const totalByTrans = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  for (const b of balances ?? []) {
    totalByTrans.set(b.transno, {
      sale_total: Number(b.sale_total ?? 0),
      paid_total: Number(b.paid_total ?? 0),
      balance: Number(b.balance ?? 0),
    })
  }

        -    for (const line of lineRows ?? []) {
    const info = prodInfoMap.get(line.prodcode)
    const existing = prodAgg.get(line.prodcode) ?? {
      prodcode: line.prodcode,
      description: info?.description ?? 'Unknown',
      unit: info?.unit ?? '-',
      totalQuantity: 0,
      totalRevenue: 0,
      transactionCount: 0,
    }

    existing.totalQuantity += Number(line.quantity ?? 0)
    existing.totalRevenue += Number(line.line_total ?? 0)
    existing.transactionCount += 1
    prodAgg.set(line.prodcode, existing)
  }
        -   const balMap = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  for (const b of balances ?? []) {
    balMap.set(b.transno, {
      sale_total: Number(b.sale_total ?? 0),
      paid_total: Number(b.paid_total ?? 0),
      balance: Number(b.balance ?? 0),
    })
  }

        - Error: Property 'transno' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'sale_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'paid_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'balance' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
        - Error: Property 'prodcode' does not exist on type 'SelectQueryError<"column 'line_total' does not exist on 'v_saleline'.">'.
        - Error: Property 'quantity' does not exist on type 'SelectQueryError<"column 'line_total' does not exist on 'v_saleline'.">'.
        - Error: Property 'line_total' does not exist on type 'SelectQueryError<"column 'line_total' does not exist on 'v_saleline'.">'.
    report actions
        - is it intentional that there is no getAuthUsercontext



why the optional check no existed in (payment, reports) schemas, whats its purpose

update needs existing id, test pages need sorting and search and create, delete, update and restore tests


too many type errors in sale services and report service also 3 errors in payment service

do we now proceed to api and route protection within the src/app folderbase?



---
```
export async function getSaleByTransNo(transNo: string) {
  const supabase = await createClient()

  const [saleRes, balRes] = await Promise.all([
    supabase
      .from('sales')
      .select(
        `
        *,
        customer:custno (custno, custname, address, payterms),
        employee:empno (empno, firstname, lastname)
      `
      )
      .eq('transno', transNo)
      .single(),
    supabase
      .from('v_sale_balance')
      .select('sale_total, paid_total, balance')
      .eq('transno', transNo)
      .maybeSingle(),
  ])

  if (saleRes.error) throw new Error(saleRes.error.message)

  return {
    ...saleRes.data,
    sale_total: Number(balRes.data?.sale_total ?? 0),
    paid_total: Number(balRes.data?.paid_total ?? 0),
    balance: Number(balRes.data?.balance ?? 0),
  }
}
Error: Property 'sale_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.

Error: Property 'paid_total' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.

Error: Property 'balance' does not exist on type 'SelectQueryError<"column 'sale_total' does not exist on 'v_sale_balance'.">'.
```


  async function handleUpdate(orNo: string) {
    setFeedback(null)
    const res = await updatePaymentAction({
      orNo,
      payDate: editForm.payDate,
      amount: Number(editForm.amount),
      payMode: editForm.payMode,
      chkNo: editForm.payMode === 'CHECK' ? editForm.chkNo : null,
    })
    Error: Object literal may only specify known properties, and 'payMode' does not exist in type '{ orNo: string; payDate: string; amount: number; }'.

    ```
    async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    const res = await recordPaymentAction({
      transNo: newPay.transNo,
      payDate: newPay.payDate,
      amount: Number(newPay.amount),
      payMode: newPay.payMode,
      chkNo: newPay.payMode === 'CHECK' ? newPay.chkNo : null,
    })
    }
    ```
    Error: Object literal may only specify known properties, and 'chkNo' does not exist in type '{ transNo: string; payDate: string; amount: number; payMode?: "CASH" | "CREDIT" | "CHECK"; }'.

    ```
    for (const line of lineRows ?? []) {
    const info = prodInfoMap.get(line.prodcode)
    const existing = prodAgg.get(line.prodcode) ?? {
      prodcode: line.prodcode,
      description: info?.description ?? 'Unknown',
      unit: info?.unit ?? '-',
      totalQuantity: 0,
      totalRevenue: 0,
      transactionCount: 0,
    }

    existing.totalQuantity += Number(line.quantity ?? 0)
    existing.totalRevenue += Number(line.line_total ?? 0)
    existing.transactionCount += 1
    prodAgg.set(line.prodcode, existing)
  }
  ```
  Error: Property 'line_total' does not exist on type '{ transno: string; prodcode: string; quantity: number; unitprice: number; amount: number; }'.


Why



---

```
export async function addProductPrice(input: AddPriceInput) {
  const supabase = await createClient()

  // Invoke add_price RPC from 008_rpc.sql (prevents backdated price conflicts with existing sales)
  const { error } = await supabase.rpc('add_price', {
    p_prodcode: input.prodCode,
    p_effdate: input.effDate,
    p_unitprice: input.unitPrice,
  })

  if (error) throw new Error(error.message)
  return { success: true }
}
```
Error: Argument of type '"add_price"' is not assignable to parameter of type '"approve_user" | "audit_stamp" | "audit_user" | "create_sale" | "get_my_access" | "get_price_as_of" | "has_right" | "is_active" | "is_admin" | "is_superadmin" | "next_custno" | ... 7 more ... | "update_sale_line"'.