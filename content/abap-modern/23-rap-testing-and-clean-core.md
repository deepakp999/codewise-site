---
title: "Testing RAP Apps and Clean Core Compliance"
description: "Write a complete ABAP Unit test for a RAP validation with SAP's transactional buffer test double, see which test double fits which dependency, and run ATC with the right check variants for ABAP Cloud and clean core."
order: 23
module: "real-world-next-steps"
module_title: "Real-World Patterns & Next Steps"
tags: ["rap testing", "abap unit", "test doubles", "atc", "clean core"]
prev_slug: "rap-feature-control"
next_slug: "rap-extensibility"
---

# Testing RAP Apps and Clean Core Compliance

## What You'll Learn
- How to call a RAP handler method from ABAP Unit
- SAP's transactional buffer test double (`cl_botd_txbufdbl_bo_test_env`)
- Which test double framework fits which dependency
- Running ATC with `ABAP_CLOUD_DEVELOPMENT_DEFAULT`, and the checks for classic code and clean core

## Why Test RAP?

TechMart's Sales Order BO now has validations, determinations, actions, draft and feature control. Clicking through every combination in the Fiori preview after each change would take hours, and you'd still miss cases. ABAP Unit tests run in seconds from ADT (Ctrl+Shift+F10), and ATC can run them automatically before a transport is released.

Test your own logic: validations, determinations, actions and feature control. Don't test that the framework can create a row; SAP tests that.

## The Problem: Handler Methods Read Through EML

`validateStatus` from Lesson 19 doesn't take the status as a parameter. It gets only keys, and reads the data itself with `READ ENTITIES ... IN LOCAL MODE`. To test it, something must answer that read with test data, without touching `ztm_salesorder`.

That's what SAP's **transactional buffer test double** does. You give it test instances; EML reads inside the code under test are served from the double. SAP's ABAP Unit cheat sheet has a complete example that tests a validation in a behavior pool this way ([ABAP Unit cheat sheet, "Testing ABAP behavior pool"](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/14_ABAP_Unit_Tests.md)). The test below follows it step by step. The class is `CL_BOTD_TXBUFDBL_BO_TEST_ENV`, with the interface `IF_BOTD_TXBUFDBL_BO_TEST_ENV`.

## Step 1: Let the Test Class In

Handler methods are private, and handler classes can't be created with `NEW`. Two small changes in the **Local Types** tab of `zbp_i_tm_salesorder` solve that. Declare the test class in advance, and make it a friend of the handler class:

```abap
CLASS ltc_salesorder DEFINITION DEFERRED FOR TESTING.
CLASS lhc_salesorder DEFINITION INHERITING FROM cl_abap_behavior_handler
  FRIENDS ltc_salesorder.
  PRIVATE SECTION.
    METHODS validateStatus FOR VALIDATE ON SAVE
      IMPORTING keys FOR SalesOrder~validateStatus.
    " ... the other handler methods from Lessons 19 to 22
ENDCLASS.
```

The test itself creates the handler with `CREATE OBJECT ... FOR TESTING`, a RAP-specific variant that exists for exactly this purpose ([EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)).

## Step 2: The Complete Test Class

Put this in the **Test Classes** tab of `zbp_i_tm_salesorder`:

```abap
CLASS ltc_salesorder DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    CONSTANTS order_uuid TYPE sysuuid_x16 VALUE '0A0B0C0D0E0F10111213141516171819'.

    CLASS-DATA cut         TYPE REF TO lhc_salesorder.
    CLASS-DATA txbuf_env   TYPE REF TO if_botd_txbufdbl_bo_test_env.
    CLASS-DATA test_double TYPE REF TO if_botd_txbufdbl_test_double.

    DATA orders   TYPE TABLE FOR CREATE zi_tm_salesorder.
    DATA failed   TYPE RESPONSE FOR FAILED LATE zi_tm_salesorder.
    DATA reported TYPE RESPONSE FOR REPORTED LATE zi_tm_salesorder.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS given_order_with_status IMPORTING status TYPE ztm_salesorder-status.

    METHODS status_new_is_accepted    FOR TESTING.
    METHODS unknown_status_is_rejected FOR TESTING.
ENDCLASS.

CLASS ltc_salesorder IMPLEMENTATION.

  METHOD class_setup.
    CREATE OBJECT cut FOR TESTING.

    txbuf_env = cl_botd_txbufdbl_bo_test_env=>create(
      environment_config = cl_botd_txbufdbl_bo_test_env=>prepare_environment_config(
        )->set_bdef_dependencies( bdef_dependencies = VALUE #( ( 'ZI_TM_SALESORDER' ) ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    txbuf_env->destroy( ).
  ENDMETHOD.

  METHOD setup.
    txbuf_env->clear_doubles( ).
    test_double = txbuf_env->get_test_double( 'ZI_TM_SALESORDER' ).
    CLEAR: orders, failed, reported.
  ENDMETHOD.

  METHOD given_order_with_status.
    orders = VALUE #( %control = VALUE #( OrderUUID  = if_abap_behv=>mk-on
                                          CustomerId = if_abap_behv=>mk-on
                                          Status     = if_abap_behv=>mk-on
                                          Currency   = if_abap_behv=>mk-on )
                      ( %cid       = 'order_1'
                        OrderUUID  = order_uuid
                        CustomerId = 'C042'
                        Status     = status
                        Currency   = 'USD' ) ).
    test_double->insert_test_data( instances = orders ).
  ENDMETHOD.

  METHOD status_new_is_accepted.
    " Given
    given_order_with_status( 'N' ).

    " When
    cut->validatestatus(
      EXPORTING keys     = CORRESPONDING #( orders )
      CHANGING  failed   = failed
                reported = reported ).

    " Then: no failure, and no message other than the state-area reset
    cl_abap_unit_assert=>assert_initial( act = failed ).
    cl_abap_unit_assert=>assert_equals( act = lines( reported-salesorder ) exp = 1 ).
    cl_abap_unit_assert=>assert_not_bound( act = reported-salesorder[ 1 ]-%msg ).
  ENDMETHOD.

  METHOD unknown_status_is_rejected.
    " Given
    given_order_with_status( 'Z' ).

    " When
    cut->validatestatus(
      EXPORTING keys     = CORRESPONDING #( orders )
      CHANGING  failed   = failed
                reported = reported ).

    " Then: exactly this order failed, with a message on the Status field
    cl_abap_unit_assert=>assert_equals( act = lines( failed-salesorder ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = failed-salesorder[ 1 ]-OrderUUID exp = order_uuid ).

    DATA(message) = reported-salesorder[ 2 ].
    cl_abap_unit_assert=>assert_equals( act = message-%element-Status exp = if_abap_behv=>mk-on ).
    cl_abap_unit_assert=>assert_equals( act = message-%msg->if_t100_dyn_msg~msgv1
                                        exp = |Status 'Z' is not valid| ).
  ENDMETHOD.

ENDCLASS.
```

What each part does:

- **`class_setup`** creates the handler and a test environment that doubles the BO `ZI_TM_SALESORDER`. Because it's a static setup, this happens once for all test methods.
- **`setup`** runs before each test method. `clear_doubles( )` empties the double, so tests can't see each other's data.
- **`given_order_with_status`** puts one order into the double. `%control` marks which fields carry values, the same as in any EML create. The key is a fixed UUID, so the assertions can check it.
- **The test methods** call the private handler method directly. A validation runs in the save sequence, and handler methods of the save sequence get the `LATE` response types, so `failed` and `reported` are typed `RESPONSE FOR FAILED LATE` and `RESPONSE FOR REPORTED LATE`, as in SAP's example. (Interaction-phase methods such as actions use the `EARLY` types.)
- **The assertions** check behaviour, not implementation details. The second test checks that the right order failed, that the message points at `Status`, and the message text. `new_message_with_text` stores the text in the message variables, which is why SAP's example reads it from `if_t100_dyn_msg~msgv1`.

Run the class with Ctrl+Shift+F10.

Output (illustrative; not executed)

```
ABAP Unit: zbp_i_tm_salesorder
  ltc_salesorder
    ✓ status_new_is_accepted
    ✓ unknown_status_is_rejected
2 tests, 0 failures
```

To see that the red test really tests something, change `'Z'` in the expected message to `'Y'` and run again. The test must fail. Then change it back.

The instances in the double are active instances (`%is_draft` initial). That's fine for a validation, which behaves the same for drafts.

## Which Test Double for Which Dependency?

SAP's ABAP Unit cheat sheet lists the frameworks:

| The code under test depends on | Use | Class |
|---|---|---|
| A RAP BO read or changed by EML (as in handler methods) | Transactional buffer test double | `CL_BOTD_TXBUFDBL_BO_TEST_ENV` |
| EML calls you want to fake completely, including their responses | EML API mock | `CL_BOTD_MOCKEMLAPI_BO_TEST_ENV` |
| ABAP SQL on tables or CDS views | ABAP SQL test double | `CL_OSQL_TEST_ENVIRONMENT` |
| Logic inside a CDS view (calculations, joins) | CDS test double | `CL_CDS_TEST_ENVIRONMENT` |
| Another class | Your own test double, or `CL_ABAP_TESTDOUBLE` | |

`validateCustomer` from Lesson 19 also reads `ztm_customer` with SQL, so its test needs two doubles: the buffer double for the order and the SQL double for the customer table. Practice 2 builds it.

## ATC: ABAP Cloud and Clean Core Checks

The ABAP Test Cockpit (ATC) runs static checks, and can run unit tests too. What it means for you depends on where your code lives.

**ABAP Cloud code (BTP ABAP environment, S/4HANA Cloud Public Edition, or objects with language version "ABAP for Cloud Development").** Using an unreleased API is already a syntax error: the object won't activate. ATC is the second gate. Its default variant is `ABAP_CLOUD_DEVELOPMENT_DEFAULT`, which includes SAP's recommended checks and ABAP Unit. When a transport is released, findings of priority 1 and 2 block it; priority 3 findings only give a notice. Exemptions can be requested and approved in ADT ([SAP Community: ATC in SAP BTP ABAP environment](https://community.sap.com/t5/technology-blog-posts-by-sap/usage-of-abap-test-cockpit-atc-for-developments-in-sap-btp-abap-environment/ba-p/13575890)).

To run it: right-click the package `ZTM_MODERN` from Lesson 3 (with your two-character code) → **Run As → ABAP Test Cockpit**. Results appear in the **ATC Problems** view.

**Classic ABAP code (S/4HANA Private Edition or on-premise).**

- To see whether code *could* move to ABAP Cloud, run **Run As → ABAP Test Cockpit With...** and choose the variant `ABAP_CLOUD_READINESS` ([ABAP for Cloud Development cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md)).
- To measure clean core levels A to D (Lesson 2), SAP added the ATC checks "Usage of APIs" and "Allowed Enhancement Technologies" in August 2025 (SAP Note 3565942). They read SAP's API classification from the public Cloudification Repository ([SAP/abap-atc-cr-cv-s4hc on GitHub](https://github.com/SAP/abap-atc-cr-cv-s4hc)). The S/4HANA 2025 release notes confirm that ATC now supports the clean core level concept ([SAP Community, ABAP platform in S/4HANA 2025](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979)).

What a finding looks like, for a classic helper that calls an unreleased function module:

Output (illustrative; not executed)

```
ATC Problems  (variant ABAP_CLOUD_READINESS)
  Priority 1  ZCL_TM_LEGACY_HELPER  Usage of not released API: function module ...
              Successor: see Cloudification Repository
```

The exact wording depends on your release. Double-click a finding for details and, where SAP lists one, the released successor.

## TechMart's Testing Strategy

| What | How | Priority |
|---|---|---|
| Validations | Unit test per validation, buffer double (+ SQL double if it reads tables) | High |
| Determinations | Unit test: call the method, then read the double and check the changed field | High |
| Actions | Unit test of the handler, checking `result` and `failed` | High |
| Feature control | Unit test of `get_instance_features`, one case per status | Medium |
| Whole flow (create, edit, activate) | EML test against the BO with the buffer double, or a manual preview check | Medium |
| ATC | `ABAP_CLOUD_DEVELOPMENT_DEFAULT` on every transport | Always |

## Common Mistakes

- **Tests against real tables.** They depend on data someone can change and leave data behind. Use the doubles.
- **No `clear_doubles( )` in `setup`.** The second test then sees the first test's data.
- **Empty test methods.** A test with only comments passes and proves nothing. Every test needs at least one assertion.
- **Only happy paths.** The rejected case is where the bugs are.
- **Treating P3 findings as noise.** They don't block the transport, but they often point at real problems.

## Practice

1. Add a test `cancelled_status_is_accepted` that checks status `X` passes the validation.

<details><summary>Show answer</summary>

Add `METHODS cancelled_status_is_accepted FOR TESTING.` to the definition, then:

```abap
METHOD cancelled_status_is_accepted.
  given_order_with_status( 'X' ).

  cut->validatestatus(
    EXPORTING keys     = CORRESPONDING #( orders )
    CHANGING  failed   = failed
              reported = reported ).

  cl_abap_unit_assert=>assert_initial( act = failed ).
ENDMETHOD.
```

</details>

2. Write a test for `validateCustomer` where the order's customer `C099` doesn't exist in `ztm_customer`. What do you add to the test class?

<details><summary>Show answer</summary>

An ABAP SQL test double for the customer table, next to the buffer double:

```abap
" definition
CLASS-DATA sql_env TYPE REF TO if_osql_test_environment.
METHODS unknown_customer_is_rejected FOR TESTING.

" class_setup: add
sql_env = cl_osql_test_environment=>create( i_dependency_list = VALUE #( ( 'ZTM_CUSTOMER' ) ) ).

" class_teardown: add
sql_env->destroy( ).

" setup: add
sql_env->clear_doubles( ).

METHOD unknown_customer_is_rejected.
  DATA customers TYPE STANDARD TABLE OF ztm_customer WITH EMPTY KEY.
  customers = VALUE #( ( customer_id = 'C042' ) ).
  sql_env->insert_test_data( customers ).

  orders = VALUE #( %control = VALUE #( OrderUUID  = if_abap_behv=>mk-on
                                        CustomerId = if_abap_behv=>mk-on )
                    ( %cid = 'order_1'  OrderUUID = order_uuid  CustomerId = 'C099' ) ).
  test_double->insert_test_data( instances = orders ).

  cut->validatecustomer(
    EXPORTING keys     = CORRESPONDING #( orders )
    CHANGING  failed   = failed
              reported = reported ).

  cl_abap_unit_assert=>assert_equals( act = lines( failed-salesorder ) exp = 1 ).
  cl_abap_unit_assert=>assert_equals( act = reported-salesorder[ 2 ]-%msg->if_t100_dyn_msg~msgv1
                                      exp = |Customer C099 does not exist| ).
ENDMETHOD.
```

Only `C042` exists in the doubled table, so the validation's `SELECT` finds nothing for `C099`.

</details>

3. A colleague runs ATC on a classic report in your S/4HANA Private Edition system with `ABAP_CLOUD_DEVELOPMENT_DEFAULT` and gets hundreds of findings. Is that the right variant? What should they use instead, and for which goal?

<details><summary>Show answer</summary>

Not for classic code. `ABAP_CLOUD_DEVELOPMENT_DEFAULT` is meant for code written in ABAP Cloud. To find out what blocks a move to ABAP Cloud, use `ABAP_CLOUD_READINESS`. To find out which clean core level (A to D) the existing code reaches, use a variant with the clean core checks "Usage of APIs" and "Allowed Enhancement Technologies".

</details>

## Key Takeaways

- Test handler methods directly: `FRIENDS` on the handler class, `CREATE OBJECT ... FOR TESTING`, and SAP's transactional buffer double for the EML reads.
- Pick the double by dependency: buffer double for EML, SQL double for tables, CDS double for view logic.
- In ABAP Cloud, unreleased APIs don't even activate. ATC with `ABAP_CLOUD_DEVELOPMENT_DEFAULT` blocks P1 and P2 findings at transport release.
- For classic code, use `ABAP_CLOUD_READINESS` and the clean core checks.

## Next Lesson

TechMart acquires GadgetWorld, whose team needs extra fields and rules on the Sales Order without changing TechMart's code. In Lesson 24 we look at **extensibility**: extending a RAP BO, released BAdIs, key-user tools and side-by-side extensions.
