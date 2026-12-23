---
title: "Extensibility — BAdIs, BO Extensions, and Side-by-Side"
description: "Extend a RAP business object without touching its code: how a BO is made extensible, how another team adds fields and validations through a BO interface, where released BAdIs and key-user tools fit, and when to build side-by-side."
order: 24
module: "real-world-next-steps"
module_title: "Real-World Patterns & Next Steps"
tags: ["abap extensibility", "rap bo extension", "badi", "side by side", "clean core"]
prev_slug: "rap-testing-and-clean-core"
next_slug: "abap-modern-whats-next"
---

# Extensibility — BAdIs, BO Extensions, and Side-by-Side

## What You'll Learn
- The three extension styles: key user, developer (on-stack), side-by-side
- What makes a RAP BO **extensible**, and what the BO's owner has to provide
- Writing a behavior extension and a field extension through a BO interface
- Where released BAdIs fit, and how they're implemented
- Choosing the right approach

## TechMart's Extensibility Challenge

TechMart acquires GadgetWorld. GadgetWorld's developers want a warranty flag on every sales order and a rule that gadgets can't be sold without one. They work in their own package and software component, with their own transports. TechMart's team owns the Sales Order BO and doesn't want GadgetWorld changing its code.

This is exactly the situation RAP extensibility was built for: one team **provides** an extensible BO, another team **extends** it. SAP uses the same mechanism for its own BOs in S/4HANA Cloud, where SAP is the provider and you're the extender. SAP's RAP630 workshop teaches it with a base BO in one package and the extension in another ([RAP630 on GitHub](https://github.com/SAP-samples/abap-platform-rap630)).

## Three Ways to Extend

| Style | Who | Where it runs | Tools |
|---|---|---|---|
| Key user | Business experts | In the S/4HANA system, no ADT | Fiori apps such as Custom Fields and Custom Logic |
| Developer (on-stack) | ABAP developers | In the same system | ADT: BO extensions, released BAdIs, your own RAP apps on released APIs |
| Side-by-side | Developers | A separate platform | Released remote APIs (OData, events) |

**Key user.** Custom fields and custom business logic are created in Fiori apps. SAP Learning describes custom fields as your own fields added to apps that are enabled for key-user extensibility, and custom logic as an enhancement implementation written in "ABAP for Key Users" in a web-based editor ([SAP Learning: Using Custom Fields and Logic](https://learning.sap.com/courses/expanding-sap-s-4hana-using-key-user-side-by-side-extensibility/using-custom-fields-and-logic_c3abf136-f83f-475d-95e0-2d21d699d890)). Older releases combine both in one app called *Custom Fields and Logic*; current Public Edition documentation refers to a separate **Custom Logic** app ([SAP Learning: Custom Business Logic](https://learning.sap.com/courses/implementing-sap-s-4hana-cloud-public-edition/using-key-user-in-app-extensibility-to-create-custom-business-logic)). Workflow tools on SAP BTP are not the key-user tool for custom logic.

**Developer.** This lesson's main topic.

**Side-by-side.** Covered at the end.

## Provider Side: Making the Sales Order Extensible

An extension can only use what the provider has opened up. For a RAP BO, SAP Learning lists the extension types: data model (fields), field behavior and behavior (actions, determinations, validations, additional save), and nodes (new child entities) ([SAP Learning: Explaining Developer Extensibility](https://learning.sap.com/learning-journeys/practicing-clean-core-extensibility-for-sap-s-4hana-cloud/explaining-developer-extensibility_f2683861-d69e-4a59-9e3e-01e3cc20fb0f)). The TechMart team enables them in four places. The code follows SAP's RAP630 base BO.

**1. The behavior definition.** The header says *which* kinds of behavior others may add, and each entity is marked `extensible`:

```
managed implementation in class zbp_i_tm_salesorder unique;
strict ( 2 );
with draft;
extensible
{
  with additional save;
  with determinations on modify;
  with determinations on save;
  with validations on save;
}

define behavior for ZI_TM_SalesOrder alias SalesOrder
persistent table ztm_salesorder
extensible
draft table ztm_so_d
query ZI_TM_SalesOrder_D
etag master LocalLastChangedAt
lock master total etag LastChangedAt
authorization master ( global, instance )
{
  ...
}
```

`query ZI_TM_SalesOrder_D` names a **draft query view**, a CDS view on the draft table. It lets extension fields be read from drafts too. RAP630's base BO has the same line.

**2. A BO interface.** Extensions never refer to `ZI_TM_SalesOrder` directly. They go through a stable **BO interface**, a CDS projection with `provider contract transactional_interface` plus an interface BDEF. SAP's released BOs follow the same idea (RAP630 uses SAP's released `I_BankTP`).

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Sales Order - BO interface'
define root view entity ZI_TM_SalesOrderTP
  provider contract transactional_interface
  as projection on ZI_TM_SalesOrder as SalesOrder
{
  key OrderUUID,
      OrderId,
      CustomerId,
      OrderDate,
      Status,
      TotalAmount,
      Currency,
      LastChangedAt,
      LocalLastChangedAt
}
```

```
interface;
extensible;
use draft;

define behavior for ZI_TM_SalesOrderTP alias SalesOrder
use etag
{
  use create;
  use update;
  use delete;

  use action Edit;
  use action Activate;
  use action Discard;
  use action Resume;
  use action Prepare;
}
```

The interface BDEF is a copy of the structure of SAP's `ZRAP630I_SHOPTP_SOL`. The `interface` that extensions name later (`extension using interface ...`) is this BDEF, not an ABAP interface such as a `zif_` class interface.

**3. Room for fields.** The CDS view gets `@AbapCatalog.extensibility` and an association `_Extension` to an *extension include view*, and the tables get an extension include structure that extenders can append to. SAP's RAP630 base view looks like this, adapted to TechMart:

```sql
@AbapCatalog.extensibility: {
  extensible: true,
  elementSuffix: 'ZGW',
  allowNewDatasources: false,
  allowNewCompositions: true,
  dataSources: [ '_Extension' ],
  quota: { maximumFields: 100, maximumBytes: 10000 }
}
define root view entity ZI_TM_SalesOrder
  as select from ztm_salesorder
  composition [0..*] of ZI_TM_SalesOrderItem as _Items
  association [0..1] to ZI_TM_Customer       as _Customer
    on $projection.CustomerId = _Customer.CustomerId
  association [1] to ZE_TM_SalesOrder        as _Extension
    on $projection.OrderUUID = _Extension.OrderUUID
{
  ...   // elements as in Lesson 10
  _Items,
  _Customer,
  _Extension
}
```

The extension include view is a plain view on the same table that, at first, contains only the key:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Extension include view for sales orders'
@AbapCatalog.viewEnhancementCategory: [ #PROJECTION_LIST ]
@AbapCatalog.extensibility: {
  extensible: true,
  elementSuffix: 'ZGW',
  allowNewDatasources: false,
  allowNewCompositions: false,
  dataSources: [ 'SalesOrder' ],
  quota: { maximumFields: 100, maximumBytes: 10000 }
}
define view entity ZE_TM_SalesOrder
  as select from ztm_salesorder as SalesOrder
{
  key order_uuid as OrderUUID
}
```

The persistent table `ztm_salesorder` and the draft table `ztm_so_d` both include an extension include structure (here `ztm_s_salesorder_ext`), which is where extenders' fields end up. Lessons 7 and 9 created `ztm_salesorder` with `@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE`; once the include is in, the category has to permit it, so compare your tables with the ones SAP's RAP630 generator creates. `elementSuffix` forces every extension field name to end in the given suffix, so extensions from different teams can't clash. The projection views (`ZI_TM_SalesOrderTP`, `ZC_TM_SalesOrder`) give their data source the alias `SalesOrder`, and the projection BDEF gets `extensible;` in its header and `extensible` on the entity, as in RAP630.

**4. Release.** Extensions from another software component may use only released objects. RAP630's extension repository notes that the base BO's components would have to be C0- and C1-released for that ([RAP630 extension project](https://github.com/SAP-samples/abap-platform-rap630-ext)). C0 is the contract for extending; Lesson 2 explains the contracts.

The full list of objects per entity (extension include, extension include view, draft query view) is in SAP's [RAP630 exercise overview](https://github.com/SAP-samples/abap-platform-rap630/blob/main/exercises/ex2/README_235.md).

## Extender Side: GadgetWorld's Changes

### A field

In SAP BTP ABAP environment and S/4HANA Cloud, the **extension field wizard** in ADT creates all the field extensions in one go. On S/4HANA 2023 you create them by hand ([RAP630 exercise 3](https://github.com/SAP-samples/abap-platform-rap630/blob/main/exercises/ex3/README.md)). Either way, the result is a set of extensions like these, in GadgetWorld's own package:

```abap
@EndUserText.label : 'GadgetWorld fields for sales orders'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
extend type ztm_s_salesorder_ext with zgw_s_salesorder_ext {
  zzwarrantyzgw : abap_boolean;
}
```

```sql
extend view entity ZE_TM_SalesOrder with {
  SalesOrder.zzwarrantyzgw as zzwarrantyzgw
}

extend view entity ZI_TM_SalesOrder with {
  _Extension.zzwarrantyzgw as zzwarrantyzgw
}

extend view entity ZI_TM_SalesOrderTP with {
  SalesOrder.zzwarrantyzgw as zzwarrantyzgw
}

extend view entity ZC_TM_SalesOrder with {
  @EndUserText.label: 'Warranty'
  @UI.lineItem: [ { hidden: false } ]
  @UI.identification: [ { hidden: false } ]
  SalesOrder.zzwarrantyzgw as zzwarrantyzgw
}
```

The base view reads the new field through `_Extension`; the projections read it from their own data source alias (here `SalesOrder`, the alias each view gives its source). RAP630 shows the same split. The draft query view needs the same one-line extension. `extend view entity` is the CDS statement for this. An extender can't add a column to TechMart's table directly; the field reaches the table only through the extension include structure the provider prepared.

### A validation

Right-click TechMart's BDEF → **New Behavior Extension**, choose GadgetWorld's package and the BO interface. Then:

```
extension using interface zi_tm_salesordertp
  implementation in class zbp_gw_salesorder_ext unique;

extend behavior for SalesOrder
{
  validation zz_validateWarranty on save { create; field zzwarrantyzgw; }

  extend draft determine action Prepare
  {
    validation zz_validateWarranty;
  }
}
```

`extend draft determine action Prepare` adds the new validation to Prepare, which Lesson 21 showed is needed for the check to run on the draft. The structure comes straight from RAP630 exercise 2 ([exercise 2](https://github.com/SAP-samples/abap-platform-rap630/blob/main/exercises/ex2/README.md)).

The implementation is an ordinary handler method, and it reads through the BO interface:

```abap
CLASS lhc_salesorder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS zz_validateWarranty FOR VALIDATE ON SAVE
      IMPORTING keys FOR SalesOrder~zz_validateWarranty.
ENDCLASS.

CLASS lhc_salesorder IMPLEMENTATION.
  METHOD zz_validateWarranty.
    READ ENTITIES OF zi_tm_salesordertp IN LOCAL MODE
      ENTITY SalesOrder
        FIELDS ( zzwarrantyzgw ) WITH CORRESPONDING #( keys )
      RESULT DATA(orders).

    LOOP AT orders INTO DATA(order).
      APPEND VALUE #( %tky = order-%tky  %state_area = 'ZZ_WARRANTY' ) TO reported-salesorder.
      IF order-zzwarrantyzgw = abap_false.
        APPEND VALUE #( %tky = order-%tky ) TO failed-salesorder.
        APPEND VALUE #( %tky        = order-%tky
                        %state_area = 'ZZ_WARRANTY'
                        %msg        = new_message_with_text(
                                        severity = if_abap_behv_message=>severity-error
                                        text     = |GadgetWorld orders need a warranty| ) ) TO reported-salesorder.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
```

The rule "gadgets need a warranty" really depends on the items' products. To keep the focus on the extension mechanics, this version requires the flag on every order; Practice 2 narrows it.

Behavior extensions can't do everything. In RAP630, an action can be added only for fields that were themselves added by an extension ([RAP630 README](https://github.com/SAP-samples/abap-platform-rap630)). The provider decides what's open, through the `extensible { ... }` block.

## Released BAdIs

A BAdI (Business Add-In) is a predefined hook where SAP code calls customer code: "before the document is saved, call any implementation of this BAdI". SAP Learning says more than 800 BAdIs are available to customers in S/4HANA Cloud ([SAP Learning: Explaining Developer Extensibility](https://learning.sap.com/learning-journeys/practicing-clean-core-extensibility-for-sap-s-4hana-cloud/explaining-developer-extensibility_f2683861-d69e-4a59-9e3e-01e3cc20fb0f)).

A BAdI isn't implemented by writing a plain class against an interface you pick yourself. The steps are:

1. **Find a released BAdI** for your business process. In ADT, the **Released Objects** tree in the Project Explorer lists released objects, and the SAP Business Accelerator Hub lists local extension points ([SAP Learning: Exploring Released APIs](https://learning.sap.com/courses/practicing-clean-core-extensibility-for-sap-s-4hana-cloud/exploring-released-apis_d80ce197-097e-4e7b-8696-b960738089c7)). Key users see the same BAdIs in the Custom Logic app, with documentation for each one's parameters.
2. **Create a BAdI enhancement implementation** in ADT for the BAdI's enhancement spot (New → Other ABAP Repository Object → BAdI Enhancement Implementation).
3. **Add a BAdI implementation** to it, pick the BAdI, and let ADT create the implementing class. The class implements the BAdI's own interface, which SAP defines; you don't invent it.
4. **Implement the method** with ABAP Cloud code, and test it (Lesson 23).

BAdIs are the right tool when SAP code is the caller, such as a check in SAP's own sales document processing. BO extensions are the right tool when you add fields and behavior to a RAP BO.

## Side-by-Side Extensibility

A side-by-side extension runs on a separate platform and talks to S/4HANA only through released remote APIs and events. Since SAP Sapphire in May 2026, SAP markets that platform as **SAP Business AI Platform**, which "unifies SAP Business Technology Platform, SAP Business Data Cloud and SAP Business AI" ([SAP News, 12 May 2026](https://news.sap.com/2026/05/sap-sapphire-sap-unveils-autonomous-enterprise/)). The ABAP environment there is the same technology you've used in this course.

```
S/4HANA system                         Separate platform (ABAP environment, CAP, ...)
┌─────────────────────────┐            ┌──────────────────────────────┐
│ Sales Order (unchanged) │ ─ OData ─▶ │ GadgetWorld warranty app     │
│ released APIs & events  │ ─ events ▶ │ own tables, own release cycle│
└─────────────────────────┘            └──────────────────────────────┘
```

Choose side-by-side when the extension has its own data model and lifecycle, when another team or release cycle owns it, or when it needs technology the ABAP stack doesn't offer.

## Choosing the Right Approach

| Scenario | Approach |
|---|---|
| A field for reporting, added by the business | Key user (Custom Fields) |
| A simple check on an SAP document | Key user (Custom Logic) or developer BAdI |
| Fields and rules on a RAP BO, developed in ADT | Developer: BO extension |
| Logic that SAP's own processing must call | Developer: released BAdI |
| A warranty-management app with its own data | Side-by-side |

Start with the simplest tool that does the job.

## Clean Core and Extensibility

All of the above, done with released objects and extension points, is clean core level A (Lesson 2). Modifying TechMart's BDEF directly from GadgetWorld's side, or using unreleased SAP objects, would not be.

## Common Mistakes

- **Extending without the provider's consent.** If the BDEF isn't `extensible`, or doesn't allow validations, the extension won't activate. Ask the owner to open it up; don't modify their objects.
- **Referring to the base BDEF instead of the BO interface.** Extensions go through the interface.
- **Field names without the suffix.** `elementSuffix` is enforced.
- **Forgetting Prepare.** A new validation must be added with `extend draft determine action Prepare`.

## Practice

1. Add a determination to GadgetWorld's extension that sets `zzwarrantyzgw` to true on create. Give the behavior extension lines.

<details><summary>Show answer</summary>

```
extend behavior for SalesOrder
{
  validation zz_validateWarranty on save { create; field zzwarrantyzgw; }
  determination zz_setWarrantyDefault on modify { create; }

  extend draft determine action Prepare
  {
    validation zz_validateWarranty;
  }
}
```

This is allowed only because TechMart's BDEF lists `with determinations on modify` in its `extensible { ... }` block. The method sets the field with `MODIFY ENTITIES OF zi_tm_salesordertp IN LOCAL MODE ... UPDATE FIELDS ( zzwarrantyzgw )`.

</details>

2. Narrow the validation: only orders with at least one item in category GADGETS need the warranty. What would you read?

<details><summary>Show answer</summary>

The items, by association, then their products' categories. That requires the BO interface to expose the `_Items` composition (with an item interface entity), because the extension may read only through the interface. Read `ENTITY SalesOrder BY \_Items FIELDS ( ProductId )`, look up the categories in the released or provided product view (for TechMart, `ZI_TM_Product`), and fail only orders that have a GADGETS item and no warranty. If the interface doesn't expose the items, that's a request to the provider team, not a reason to read TechMart's tables directly.

</details>

3. For each case, pick key user, BAdI, BO extension or side-by-side: (a) a "VIP customer" checkbox for a sales report; (b) GadgetWorld's warranty claims, with their own screens and tables; (c) a field and a validation on TechMart's RAP Sales Order, built by developers.

<details><summary>Show answer</summary>

(a) Key user: a custom field. (b) Side-by-side: it has its own data model and lifecycle. (c) Developer BO extension: an extension field plus a behavior extension through the BO interface.

</details>

## Key Takeaways

- The BO's owner decides what's extensible: `extensible { ... }` in the BDEF, `extensible` per entity, a BO interface, and extension includes for fields.
- Extenders write `extension using interface ...` and `extend behavior for ...`, and `extend view entity` for fields, in their own package.
- Released BAdIs are implemented through a BAdI enhancement implementation in ADT, not a free-standing class.
- Key-user tools are Fiori apps (Custom Fields, Custom Logic); side-by-side extensions use released remote APIs.

## Next Lesson

You've built, tested and extended a complete RAP application. In the final lesson we look ahead: the **C_ABAPD certification**, recent ABAP platform features, ABAP AI tools, and resources to keep learning.
