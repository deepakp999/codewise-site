---
title: "CDS Access Control — Authorization at the View Level"
description: "Learn how CDS access control (DCL) filters rows declaratively: PFCG conditions, path expressions, full access rules, inherited conditions, and what each @AccessControl.authorizationCheck value really does."
order: 12
module: "cds-views"
module_title: "CDS Views"
tags: ["cds access control", "dcl", "authorization", "abap cloud", "row level security"]
prev_slug: "cds-parameters-and-input"
next_slug: "what-is-rap"
---

# CDS Access Control — Authorization at the View Level

## What You'll Learn
- How a CDS role (DCL) replaces scattered AUTHORITY-CHECK statements for reads
- Writing a PFCG condition, including one that follows an association
- Full access rules, literal conditions, and combining conditions
- Inheriting conditions for projections and for child entities
- The five values of `@AccessControl.authorizationCheck` and what each one does at runtime

## From AUTHORITY-CHECK to DCL

In classic ABAP, a report that reads orders checks authorization in code:

```abap
" Classic: the check lives in every program that reads orders
AUTHORITY-CHECK OBJECT 'Z_TM_ORD'
  ID 'ZTM_REGION' FIELD ls_customer-country
  ID 'ACTVT'      FIELD '03'.
IF sy-subrc <> 0.
  CONTINUE. " skip this order
ENDIF.
```

Every program must remember the check, and they drift apart. A **CDS role**, written in the Data Control Language (DCL), attaches the rule to the view once. Every ABAP SQL read of the view then gets the filter, including reads by the RAP runtime and OData.

DCL covers **reading**. Who may create, change or delete orders is RAP authorization control, in the behavior definition (Lessons 14 and 22).

## Prerequisite: an Authorization Object

A PFCG condition checks the user's values in an authorization object. TechMart uses `Z_TM_ORD` with two fields: `ZTM_REGION` (a country) and `ACTVT` (activity). Both names contain `TM`, so on the trial they get your two-character code too (Lesson 3). Lesson 22 reuses the same object for create, change and delete checks. In ADT you create an **Authorization Field** and then an **Authorization Object**. SAP's tutorial walks through the full chain, including the IAM app and business catalog that finally grant the object to users ([SAP tutorial: authorization in the ABAP environment](https://developers.sap.com/tutorials/abap-environment-authorization.md)). That tutorial lists a licensed ABAP environment as prerequisite, so on a shared trial you may not be able to grant yourself the values; see "Working on a trial" below.

## A Role with a PFCG Condition

In ADT: right-click the view → **New Access Control**, template *Define Role with PFCG Aspect*. SAP strongly recommends giving the access control the same name as the entity it protects; it is a recommendation, not a rule ([SAP Learning: preventing unauthorized access](https://learning.sap.com/learning-journeys/acquire-core-abap-skills/preventing-unauthorized-access-to-data_e73ee8f7-8547-44d6-95a8-2675a62ee0cf)).

The country is not a field of the order; it belongs to the customer. A PFCG condition can name an element "directly or by using a path expression" ([PFCG condition, keyword docs mirror](https://eduardocopat.github.io/abap-docs/7.54/abencds_f1_cond_pfcg)), so the role follows `_Customer` from Lesson 10:

```sql
@EndUserText.label: 'TechMart sales orders by customer country'
@MappingRole: true
define role ZI_TM_SalesOrder {
  grant select on ZI_TM_SalesOrder
    where ( _Customer.Country ) = aspect pfcg_auth( Z_TM_ORD, ZTM_REGION, ACTVT = '03' );
}
```

Read it as: the user may see an order if they have `Z_TM_ORD` with activity 03 (display) and a `ZTM_REGION` value that matches the customer's country. Rules from the keyword docs:

- The number of elements in the parentheses must equal the number of authorization fields mapped (here one: `ZTM_REGION`).
- `ACTVT = '03'` is a fixed value: only authorizations with display activity count.
- With `=`, a user with no matching authorization sees **no rows**. A user with full authorization (`*`) for the field gets no filter on it.

## What the Filter Does

The role acts like an invisible WHERE condition on every read:

```abap
" What the developer writes
SELECT FROM zi_tm_salesorder
  FIELDS OrderId, TotalAmount, Currency
  INTO TABLE @DATA(orders).
```

### Output (illustrative; not executed)

With the Lesson 9 demo data:

```
User's ZTM_REGION values   Orders returned
------------------------   ------------------------------
DE                         0000001002
IN, DE                     0000001001, 0000001002, 0000001004
(none)                     (no rows)
*                          all four orders
```

## Combining Conditions

Conditions combine with `and` and `or`. A literal condition compares an element with a literal:

```sql
@EndUserText.label: 'TechMart sales orders by country, no cancelled'
@MappingRole: true
define role ZI_TM_SalesOrder {
  grant select on ZI_TM_SalesOrder
    where ( _Customer.Country ) = aspect pfcg_auth( Z_TM_ORD, ZTM_REGION, ACTVT = '03' )
      and Status <> 'X';
}
```

This is one *version* of the role above, not a second object: only one access control can carry the name `ZI_TM_SalesOrder`.

## Full Access

A `grant select on` rule **without** `where` is a full access rule: it grants access to the entity with no conditions ([access rule, keyword docs mirror](https://eduardocopat.github.io/abap-docs/7.54/abencds_dcl_role_grant_rule)).

```sql
@EndUserText.label: 'TechMart sales orders, full access'
@MappingRole: true
define role ZI_TM_SalesOrder {
  grant select on ZI_TM_SalesOrder;
}
```

There is no `_granted_access` keyword and no `where true`; leaving out `where` is the syntax.

## Inheriting Conditions

### Projections

The Fiori app reads `ZC_TM_SalesOrder`, the projection from Lesson 10. Give it its own role that reuses the conditions of the view it projects, the pattern SAP Learning uses for its projection views:

```sql
@EndUserText.label: 'TechMart sales order projection'
@MappingRole: true
define role ZC_TM_SalesOrder {
  grant select on ZC_TM_SalesOrder
    where inheriting conditions from entity ZI_TM_SalesOrder;
}
```

When the base role changes, the projection follows.

### Child entities

Items should be visible only when their order is. The item view has no `_Customer`, but it has `_SalesOrder`. `replacing { root with ... }` prefixes every element in the inherited conditions with a path, so `_Customer.Country` becomes `_SalesOrder._Customer.Country` ([inheritance conditions, keyword docs mirror](https://eduardocopat.github.io/abap-docs/7.54/abencds_f1_cond_inherit)):

```sql
@EndUserText.label: 'TechMart sales order items'
@MappingRole: true
define role ZI_TM_SalesOrderItem {
  grant select on ZI_TM_SalesOrderItem
    where inheriting conditions from entity ZI_TM_SalesOrder
      replacing { root with _SalesOrder };
}
```

A subquery such as `where ( OrderId ) in ( select ... )` is not DCL syntax; use inheritance or a path expression.

## The @AccessControl Annotation

Every view entity carries `@AccessControl.authorizationCheck`. What the values mean, per [SAP Learning](https://learning.sap.com/learning-journeys/acquire-core-abap-skills/preventing-unauthorized-access-to-data_e73ee8f7-8547-44d6-95a8-2675a62ee0cf):

| Value | Design time | Runtime |
|---|---|---|
| `#NOT_REQUIRED` | No check that a role exists | A role is still applied **if one exists** |
| `#CHECK` | Syntax **warning** if no role protects the view | Role applied if it exists |
| `#MANDATORY` | As `#CHECK` | **Runtime error** if no role exists |
| `#NOT_ALLOWED` | Warning if a role exists | No access control; any role is ignored |
| `#PRIVILEGED_ONLY` | | The view is meant to be read with ABAP SQL `WITH PRIVILEGED ACCESS` |

Two consequences for this course. First, `#NOT_REQUIRED` does **not** mean "open": once you activate the role above, every read of `ZI_TM_SalesOrder` is filtered, even though Lessons 10 and 14 annotate the view with `#NOT_REQUIRED`. Second, `#CHECK` only warns. If a missing role must stop the read, use `#MANDATORY`. For production views with a role, `#CHECK` or `#MANDATORY` documents the intent.

## Working on a Trial

If you can't grant yourself `Z_TM_ORD`, the PFCG role hides every order from you, and the Fiori app in Lesson 15 shows an empty list. For the rest of the course, keep the **full access** version of `ZI_TM_SalesOrder` active, and the inheriting roles for the projection and items. Inheriting from a full access rule is allowed; the role activates with a syntax warning, which is expected here. Create the base role first: inheriting from an entity that has no access conditions at all is a syntax error unless you add `default true` or `default false` after the entity name. Switch to the PFCG version only on a system where an administrator can assign the authorization.

## Common Mistakes

- **Assuming `#NOT_REQUIRED` turns access control off.** It only skips the design-time check; an existing role still filters.
- **Assuming `#CHECK` enforces a role.** It warns. `#MANDATORY` raises a runtime error when no role exists.
- **Filtering on a field the view doesn't have.** `Country` is on the customer; reach it through `_Customer`.
- **Testing only with your own user.** A developer with `*` sees everything. Test with a restricted user.
- **Thinking DCL protects changes.** DCL filters reads. Create, update and delete are protected by RAP authorization (Lesson 22).

## Practice

**1.** Write a role for `ZI_TM_Customer` (Lesson 7) so a user sees only customers in countries they are authorized for with `Z_TM_ORD`, activity 03.

<details><summary>Show answer</summary>

```sql
@EndUserText.label: 'TechMart customers by country'
@MappingRole: true
define role ZI_TM_Customer {
  grant select on ZI_TM_Customer
    where ( Country ) = aspect pfcg_auth( Z_TM_ORD, ZTM_REGION, ACTVT = '03' );
}
```

Here `Country` is an element of the view itself, so no path is needed.

</details>

**2.** Write the role for the item projection `ZC_TM_SalesOrderItem`.

<details><summary>Show answer</summary>

```sql
@EndUserText.label: 'TechMart sales order item projection'
@MappingRole: true
define role ZC_TM_SalesOrderItem {
  grant select on ZC_TM_SalesOrderItem
    where inheriting conditions from entity ZI_TM_SalesOrderItem;
}
```

It inherits from the item interface view, which in turn inherits from the order through `_SalesOrder`.

</details>

**3.** A colleague sets `@AccessControl.authorizationCheck: #NOT_REQUIRED` on `ZI_TM_SalesOrder` "so that the trial user can see all data", while the PFCG role is still active. Will the trial user see the orders? What should they do instead?

<details><summary>Show answer</summary>

No. `#NOT_REQUIRED` only switches off the design-time check; the existing role is still applied at runtime, and a user without `Z_TM_ORD` sees no rows. Replace the role body with the full access rule `grant select on ZI_TM_SalesOrder;` (or assign the authorization). `#NOT_ALLOWED` would also ignore the role, but then the view can never be protected without changing it again.

</details>

## Next Lesson

Module 2 is complete: you can model data with CDS view entities, associations, compositions, annotations, parameters and access control. In Lesson 13, **Module 3: RAP Fundamentals** starts with the big picture of the ABAP RESTful Application Programming Model.
