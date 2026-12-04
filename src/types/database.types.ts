
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_user": {
                  Row: {
                    "created_at": string,"email": string,"firstname": string,"id": string,"lastname": string,"role": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"firstname": string,"id": string,"lastname": string,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"firstname"?: string,"id"?: string,"lastname"?: string,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"action_at": string,"action_by": string,"audit_id": number,"new_values": Json | null,"old_values": Json | null,"record_key": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"action_at"?: string,"action_by": string,"audit_id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"record_key"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"action_at"?: string,"action_by"?: string,"audit_id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"record_key"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"customer": {
                  Row: {
                    "address": string | null,"custname": string | null,"custno": string,"is_deleted": boolean,"payterm": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"custname"?: string | null,"custno": string,"is_deleted"?: boolean,"payterm"?: string | null,"stamp"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"custname"?: string | null,"custno"?: string,"is_deleted"?: boolean,"payterm"?: string | null,"stamp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"department": {
                  Row: {
                    "deptcode": string,"deptname": string | null,"is_deleted": boolean,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "deptcode": string,"deptname"?: string | null,"is_deleted"?: boolean,"stamp"?: string | null
                  }
                  Update: {
                    "deptcode"?: string,"deptname"?: string | null,"is_deleted"?: boolean,"stamp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"employee": {
                  Row: {
                    "birthdate": string | null,"empno": string,"firstname": string | null,"gender": string | null,"hiredate": string | null,"is_deleted": boolean,"lastname": string | null,"sepdate": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birthdate"?: string | null,"empno": string,"firstname"?: string | null,"gender"?: string | null,"hiredate"?: string | null,"is_deleted"?: boolean,"lastname"?: string | null,"sepdate"?: string | null,"stamp"?: string | null
                  }
                  Update: {
                    "birthdate"?: string | null,"empno"?: string,"firstname"?: string | null,"gender"?: string | null,"hiredate"?: string | null,"is_deleted"?: boolean,"lastname"?: string | null,"sepdate"?: string | null,"stamp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"job": {
                  Row: {
                    "is_deleted": boolean,"jobcode": string,"jobdesc": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "is_deleted"?: boolean,"jobcode": string,"jobdesc"?: string | null,"stamp"?: string | null
                  }
                  Update: {
                    "is_deleted"?: boolean,"jobcode"?: string,"jobdesc"?: string | null,"stamp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"jobhistory": {
                  Row: {
                    "deptcode": string | null,"effdate": string,"empno": string,"is_deleted": boolean,"jobcode": string,"salary": number | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "deptcode"?: string | null,"effdate": string,"empno": string,"is_deleted"?: boolean,"jobcode": string,"salary"?: number | null,"stamp"?: string | null
                  }
                  Update: {
                    "deptcode"?: string | null,"effdate"?: string,"empno"?: string,"is_deleted"?: boolean,"jobcode"?: string,"salary"?: number | null,"stamp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobhistory_deptcode_fkey"
      columns: ["deptcode"]
isOneToOne: false
      referencedRelation: "department"
      referencedColumns: ["deptcode"]
    },{
      foreignKeyName: "jobhistory_deptcode_fkey"
      columns: ["deptcode"]
isOneToOne: false
      referencedRelation: "department_active"
      referencedColumns: ["deptcode"]
    },{
      foreignKeyName: "jobhistory_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "jobhistory_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "jobhistory_jobcode_fkey"
      columns: ["jobcode"]
isOneToOne: false
      referencedRelation: "job"
      referencedColumns: ["jobcode"]
    },{
      foreignKeyName: "jobhistory_jobcode_fkey"
      columns: ["jobcode"]
isOneToOne: false
      referencedRelation: "job_active"
      referencedColumns: ["jobcode"]
    }
                  ]
                },"module": {
                  Row: {
                    "module_code": string,"module_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "module_code": string,"module_name": string
                  }
                  Update: {
                    "module_code"?: string,"module_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment": {
                  Row: {
                    "amount": number | null,"is_deleted": boolean,"orno": string,"paydate": string | null,"stamp": string | null,"transno": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"is_deleted"?: boolean,"orno": string,"paydate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                  }
                  Update: {
                    "amount"?: number | null,"is_deleted"?: boolean,"orno"?: string,"paydate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales_active"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_balance"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_total"
      referencedColumns: ["transno"]
    }
                  ]
                },"pricehist": {
                  Row: {
                    "effdate": string,"is_deleted": boolean,"prodcode": string,"stamp": string | null,"unitprice": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "effdate": string,"is_deleted"?: boolean,"prodcode": string,"stamp"?: string | null,"unitprice"?: number | null
                  }
                  Update: {
                    "effdate"?: string,"is_deleted"?: boolean,"prodcode"?: string,"stamp"?: string | null,"unitprice"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pricehist_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "pricehist_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product_active"
      referencedColumns: ["prodcode"]
    }
                  ]
                },"product": {
                  Row: {
                    "description": string | null,"is_deleted": boolean,"prodcode": string,"stamp": string | null,"unit": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_deleted"?: boolean,"prodcode": string,"stamp"?: string | null,"unit"?: string | null
                  }
                  Update: {
                    "description"?: string | null,"is_deleted"?: boolean,"prodcode"?: string,"stamp"?: string | null,"unit"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"right_catalog": {
                  Row: {
                    "description": string,"module_code": string,"right_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"module_code": string,"right_code": string
                  }
                  Update: {
                    "description"?: string,"module_code"?: string,"right_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "right_catalog_module_code_fkey"
      columns: ["module_code"]
isOneToOne: false
      referencedRelation: "module"
      referencedColumns: ["module_code"]
    }
                  ]
                },"sales": {
                  Row: {
                    "custno": string | null,"empno": string | null,"is_deleted": boolean,"salesdate": string | null,"stamp": string | null,"transno": string
                  }
                  ComputedFields: never
                  Insert: {
                    "custno"?: string | null,"empno"?: string | null,"is_deleted"?: boolean,"salesdate"?: string | null,"stamp"?: string | null,"transno": string
                  }
                  Update: {
                    "custno"?: string | null,"empno"?: string | null,"is_deleted"?: boolean,"salesdate"?: string | null,"stamp"?: string | null,"transno"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer_active"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "v_customer_balance"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    }
                  ]
                },"salesdetail": {
                  Row: {
                    "is_deleted": boolean,"prodcode": string,"quantity": number | null,"stamp": string | null,"transno": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_deleted"?: boolean,"prodcode": string,"quantity"?: number | null,"stamp"?: string | null,"transno": string
                  }
                  Update: {
                    "is_deleted"?: boolean,"prodcode"?: string,"quantity"?: number | null,"stamp"?: string | null,"transno"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product_active"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales_active"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_balance"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_total"
      referencedColumns: ["transno"]
    }
                  ]
                },"user_module": {
                  Row: {
                    "module_code": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "module_code": string,"user_id": string
                  }
                  Update: {
                    "module_code"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_module_module_code_fkey"
      columns: ["module_code"]
isOneToOne: false
      referencedRelation: "module"
      referencedColumns: ["module_code"]
    },{
      foreignKeyName: "user_module_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "app_user"
      referencedColumns: ["id"]
    }
                  ]
                },"user_right": {
                  Row: {
                    "right_code": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "right_code": string,"user_id": string
                  }
                  Update: {
                    "right_code"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_right_right_code_fkey"
      columns: ["right_code"]
isOneToOne: false
      referencedRelation: "right_catalog"
      referencedColumns: ["right_code"]
    },{
      foreignKeyName: "user_right_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "app_user"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "customer_active": {
                  Row: {
                    "address": string | null,"custname": string | null,"custno": string,"is_deleted": boolean,"payterm": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "address"?: string | null,"custname"?: string | null,"custno"?: string | null,"is_deleted"?: boolean | null,"payterm"?: string | null,"stamp"?: string | null
                         }
                        Update: {
                           "address"?: string | null,"custname"?: string | null,"custno"?: string | null,"is_deleted"?: boolean | null,"payterm"?: string | null,"stamp"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"department_active": {
                  Row: {
                    "deptcode": string,"deptname": string | null,"is_deleted": boolean,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "deptcode"?: string | null,"deptname"?: string | null,"is_deleted"?: boolean | null,"stamp"?: string | null
                         }
                        Update: {
                           "deptcode"?: string | null,"deptname"?: string | null,"is_deleted"?: boolean | null,"stamp"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"employee_active": {
                  Row: {
                    "birthdate": string | null,"empno": string,"firstname": string | null,"gender": string | null,"hiredate": string | null,"is_deleted": boolean,"lastname": string | null,"sepdate": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "birthdate"?: string | null,"empno"?: string | null,"firstname"?: string | null,"gender"?: string | null,"hiredate"?: string | null,"is_deleted"?: boolean | null,"lastname"?: string | null,"sepdate"?: string | null,"stamp"?: string | null
                         }
                        Update: {
                           "birthdate"?: string | null,"empno"?: string | null,"firstname"?: string | null,"gender"?: string | null,"hiredate"?: string | null,"is_deleted"?: boolean | null,"lastname"?: string | null,"sepdate"?: string | null,"stamp"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"job_active": {
                  Row: {
                    "is_deleted": boolean,"jobcode": string,"jobdesc": string | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "is_deleted"?: boolean | null,"jobcode"?: string | null,"jobdesc"?: string | null,"stamp"?: string | null
                         }
                        Update: {
                           "is_deleted"?: boolean | null,"jobcode"?: string | null,"jobdesc"?: string | null,"stamp"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"jobhistory_active": {
                  Row: {
                    "deptcode": string | null,"effdate": string,"empno": string,"is_deleted": boolean,"jobcode": string,"salary": number | null,"stamp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "deptcode"?: string | null,"effdate"?: string | null,"empno"?: string | null,"is_deleted"?: boolean | null,"jobcode"?: string | null,"salary"?: number | null,"stamp"?: string | null
                         }
                        Update: {
                           "deptcode"?: string | null,"effdate"?: string | null,"empno"?: string | null,"is_deleted"?: boolean | null,"jobcode"?: string | null,"salary"?: number | null,"stamp"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "jobhistory_deptcode_fkey"
      columns: ["deptcode"]
isOneToOne: false
      referencedRelation: "department"
      referencedColumns: ["deptcode"]
    },{
      foreignKeyName: "jobhistory_deptcode_fkey"
      columns: ["deptcode"]
isOneToOne: false
      referencedRelation: "department_active"
      referencedColumns: ["deptcode"]
    },{
      foreignKeyName: "jobhistory_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "jobhistory_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "jobhistory_jobcode_fkey"
      columns: ["jobcode"]
isOneToOne: false
      referencedRelation: "job"
      referencedColumns: ["jobcode"]
    },{
      foreignKeyName: "jobhistory_jobcode_fkey"
      columns: ["jobcode"]
isOneToOne: false
      referencedRelation: "job_active"
      referencedColumns: ["jobcode"]
    }
                  ]
                },"payment_active": {
                  Row: {
                    "amount": number | null,"is_deleted": boolean,"orno": string,"paydate": string | null,"stamp": string | null,"transno": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "amount"?: number | null,"is_deleted"?: boolean | null,"orno"?: string | null,"paydate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Update: {
                           "amount"?: number | null,"is_deleted"?: boolean | null,"orno"?: string | null,"paydate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales_active"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_balance"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "payment_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_total"
      referencedColumns: ["transno"]
    }
                  ]
                },"pricehist_active": {
                  Row: {
                    "effdate": string,"is_deleted": boolean,"prodcode": string,"stamp": string | null,"unitprice": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "effdate"?: string | null,"is_deleted"?: boolean | null,"prodcode"?: string | null,"stamp"?: string | null,"unitprice"?: number | null
                         }
                        Update: {
                           "effdate"?: string | null,"is_deleted"?: boolean | null,"prodcode"?: string | null,"stamp"?: string | null,"unitprice"?: number | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "pricehist_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "pricehist_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product_active"
      referencedColumns: ["prodcode"]
    }
                  ]
                },"product_active": {
                  Row: {
                    "description": string | null,"is_deleted": boolean,"prodcode": string,"stamp": string | null,"unit": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "description"?: string | null,"is_deleted"?: boolean | null,"prodcode"?: string | null,"stamp"?: string | null,"unit"?: string | null
                         }
                        Update: {
                           "description"?: string | null,"is_deleted"?: boolean | null,"prodcode"?: string | null,"stamp"?: string | null,"unit"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"sales_active": {
                  Row: {
                    "custno": string | null,"empno": string | null,"is_deleted": boolean,"salesdate": string | null,"stamp": string | null,"transno": string
                  }
                  ComputedFields: never
                  Insert: {
                           "custno"?: string | null,"empno"?: string | null,"is_deleted"?: boolean | null,"salesdate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Update: {
                           "custno"?: string | null,"empno"?: string | null,"is_deleted"?: boolean | null,"salesdate"?: string | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer_active"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "v_customer_balance"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    }
                  ]
                },"salesdetail_active": {
                  Row: {
                    "is_deleted": boolean,"prodcode": string,"quantity": number | null,"stamp": string | null,"transno": string
                  }
                  ComputedFields: never
                  Insert: {
                           "is_deleted"?: boolean | null,"prodcode"?: string | null,"quantity"?: number | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Update: {
                           "is_deleted"?: boolean | null,"prodcode"?: string | null,"quantity"?: number | null,"stamp"?: string | null,"transno"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product_active"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales_active"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_balance"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_total"
      referencedColumns: ["transno"]
    }
                  ]
                },"v_customer_balance": {
                  Row: {
                    "custname": string | null,"custno": string,"is_deleted": boolean,"payterm": string | null,"total_balance": number | null,"total_paid": number | null,"total_sales": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_sale_balance": {
                  Row: {
                    "custno": string | null,"empno": string | null,"is_deleted": boolean,"open_balance": number | null,"paid_amount": number | null,"salesdate": string | null,"stamp": string | null,"total_amount": number | null,"transno": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer_active"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "v_customer_balance"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    }
                  ]
                },"v_sale_total": {
                  Row: {
                    "custno": string | null,"empno": string | null,"is_deleted": boolean,"salesdate": string | null,"stamp": string | null,"total_amount": number | null,"transno": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "customer_active"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_custno_fkey"
      columns: ["custno"]
isOneToOne: false
      referencedRelation: "v_customer_balance"
      referencedColumns: ["custno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee"
      referencedColumns: ["empno"]
    },{
      foreignKeyName: "sales_empno_fkey"
      columns: ["empno"]
isOneToOne: false
      referencedRelation: "employee_active"
      referencedColumns: ["empno"]
    }
                  ]
                },"v_saleline": {
                  Row: {
                    "amount": number | null,"description": string | null,"is_deleted": boolean,"prodcode": string,"quantity": number | null,"stamp": string | null,"transno": string,"unit": string | null,"unitprice": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_prodcode_fkey"
      columns: ["prodcode"]
isOneToOne: false
      referencedRelation: "product_active"
      referencedColumns: ["prodcode"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "sales_active"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_balance"
      referencedColumns: ["transno"]
    },{
      foreignKeyName: "salesdetail_transno_fkey"
      columns: ["transno"]
isOneToOne: false
      referencedRelation: "v_sale_total"
      referencedColumns: ["transno"]
    }
                  ]
                }
          }
          Functions: {
            "add_price":
{ Args: { "p_effdate": string,"p_prodcode": string,"p_unitprice": number }; Returns: undefined
                           },
"approve_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"audit_stamp":
{ Args: { "p_action": string }; Returns: string
                           },
"audit_user":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"cascade_restore":
{ Args: { "p_entity": string,"p_key": string }; Returns: undefined
                           },
"cascade_soft_delete":
{ Args: { "p_entity": string,"p_key": string }; Returns: undefined
                           },
"check_email_status":
{ Args: { "p_email": string }; Returns: {
              "account_status": string,"exists_in_auth": boolean
            }[]
                           },
"create_sale":
{ Args: { "p_custno": string,"p_empno": string,"p_lines": Json,"p_salesdate": string }; Returns: string
                           },
"get_my_access":
{ Args: { "p_user_id"?: string }; Returns: Json
                           },
"get_price_as_of":
{ Args: { "p_as_of_date": string,"p_prodcode": string }; Returns: number
                           },
"has_right":
{ Args: { "p_right_code": string,"p_user_id"?: string }; Returns: boolean
                           },
"is_active":
{ Args: { "p_user_id"?: string }; Returns: boolean
                           },
"is_admin":
{ Args: { "p_user_id"?: string }; Returns: boolean
                           },
"is_superadmin":
{ Args: { "p_user_id"?: string }; Returns: boolean
                           },
"next_custno":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"next_empno":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"next_orno":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"next_prodcode":
{ Args: { "p_prefix"?: string }; Returns: { error: true } & "Could not choose the best candidate function between: public.next_prodcode(p_prefix => text), public.next_prodcode(p_prefix => varchar). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
                           } |
{ Args: { "p_prefix"?: string }; Returns: { error: true } & "Could not choose the best candidate function between: public.next_prodcode(p_prefix => text), public.next_prodcode(p_prefix => varchar). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
                           },
"next_transno":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"preview_delete_impact":
{ Args: { "p_entity": string,"p_key": string }; Returns: Json
                           },
"record_payment":
{ Args: { "p_amount": number,"p_paydate": string,"p_paymode"?: string,"p_transno": string }; Returns: string
                           },
"reset_user_password":
{ Args: { "p_email": string,"p_new_password": string }; Returns: boolean
                           },
"user_has_password":
{ Args: { "p_user_id"?: string }; Returns: boolean
                           },
"remove_user_password":
{ Args: { "p_user_id"?: string }; Returns: boolean
                           },
"set_user_rights":
{ Args: { "p_rights": (string)[],"p_user_id": string }; Returns: undefined
                           },
"set_user_role":
{ Args: { "p_role": string,"p_user_id": string }; Returns: undefined
                           },
"update_sale_line":
{ Args: { "p_prodcode": string,"p_quantity": number,"p_transno": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
