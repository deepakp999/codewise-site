---
title: "Enhancements — User Exits, BADIs, and the Enhancement Framework"
description: "Extend SAP without modifying it: user exits, customer exits, classic and new BAdIs, enhancement points, and how SAP's clean core levels rank each option."
order: 29
module: "real-world-skills"
module_title: "Real-World Skills & Interview Prep"
tags: ["abap", "enhancements", "badi", "user exit", "customer exit", "clean core", "advanced"]
prev_slug: "debugging"
next_slug: "interview-questions-abap"
---

# Enhancements — User Exits, BAdIs, and the Enhancement Framework

## What You'll Learn
- Why you don't modify SAP's code, and what clean core means for extensions
- User exits and customer exits, the older techniques
- Classic BAdIs and new (kernel) BAdIs, with a complete BAdI of your own
- Implicit and explicit enhancements in the Enhancement Framework
- How to find the right place to enhance

## Why Not Simply Change SAP's Code?

SAP delivers its code with every support package and upgrade. If you change a standard program (a **modification**), each upgrade brings a new version of that code, and someone has to compare and re-apply your change (transaction SPAU) before the system works again. Do that a few hundred times and upgrades become projects.

**Enhancements** are hooks that SAP, or the Enhancement Framework, provides so that your code runs at a defined place without changing SAP's objects.

### Clean core: SAP's ranking of extensions

For S/4HANA, SAP grades extensions by how safe they are for upgrades. SAP News described the current [clean core levels in August 2025](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/):

| Level | What it contains |
|---|---|
| A | Only publicly released, stable SAP interfaces (ABAP Cloud on-stack, or side-by-side on SAP BTP) |
| B | Also uses SAP's **classic APIs** and technologies, which are documented and generally upgrade-stable |
| C | Accesses SAP **internal objects**; partially compliant, with higher upgrade risk |
| D | Not recommended: **modifications**, write access to SAP tables, **implicit enhancements** and other explicitly non-recommended objects |

SAP's learning content on clean-core extensions also lists "old-school", tightly coupled enhancements, naming [user exits, classic BAdIs and implicit enhancements](https://learning.sap.com/courses/sap-enterprise-architects/exploring-how-to-make-extensions-clean-core-compliant_d285a299-b152-452f-9cb4-ed3f6e382b10), as technical debt. That doesn't make them forbidden in a classic system; it tells you to keep them few and thin, and to prefer released APIs and BAdIs for new work. The released BAdIs of S/4HANA, and the ABAP Cloud way of implementing them, are covered in the [ABAP Modern course](/abap-modern).

## The Generations

You'll find all of these in a real system, roughly in this order of age:

1. **User exits:** empty subroutines in SAP includes, mainly in SD
2. **Customer exits:** empty function modules called with `CALL CUSTOMER-FUNCTION`
3. **Classic BAdIs:** object-oriented, defined in SE18 and implemented in SE19
4. **Enhancement Framework:** new BAdIs, explicit enhancement points and sections, and implicit enhancements

## User Exits

User exits are `FORM` routines that SAP left empty in special includes, such as `MV45AFZZ` for sales orders (program `SAPMV45A`, transactions VA01/VA02). Because those includes are SAP objects, filling them in is technically a modification, registered and checked at upgrade time like any other.

`USEREXIT_SAVE_DOCUMENT_PREPARE` runs before a sales order is saved. The order items are in the internal table `XVBAP` (with header line), and deleted items are marked with update flag `D`:

```abap
FORM userexit_save_document_prepare.
  " Every item must have a plant before the order is saved
  LOOP AT xvbap INTO DATA(ls_item) WHERE updkz <> 'D'.
    IF ls_item-werks IS INITIAL.
      MESSAGE |Item { ls_item-posnr } has no plant| TYPE 'E'.
    ENDIF.
  ENDLOOP.
ENDFORM.
```

An `E` message in this exit stops the save and sends the user back to the order. Keep such checks short, and put real logic in a class that the exit calls.

## Customer Exits

Customer exits are function modules that SAP calls with `CALL CUSTOMER-FUNCTION '001'` and leaves empty for you. Each has an include starting with `ZX` in which you write your code. You manage them in two transactions:

- **SMOD** lists the available enhancements (bundles of exits) and their documentation.
- **CMOD** creates a **project**, assigns enhancements to it, and activates it. Your code runs only while the project is active.

To find them, search the main program of a transaction for `CALL CUSTOMER-FUNCTION`; the called function module is named `EXIT_<program>_<number>`.

## Classic BAdIs

BAdIs (Business Add-Ins) replaced exits with interfaces and classes. A classic BAdI is defined in **SE18** and implemented in **SE19**. When you create an implementation, SE19 generates a global class, by default named `ZCL_IM_<implementation>`, that implements the BAdI's interface `IF_EX_<badi>`. You only write the method bodies.

A widely used example is `ME_PROCESS_PO_CUST` for purchase orders (ME21N/ME22N). Its method `PROCESS_ITEM` receives each item as an object reference:

```abap
METHOD if_ex_me_process_po_cust~process_item.
  " im_item TYPE REF TO if_purchase_order_item_mm (from the BAdI interface)
  DATA(ls_item) = im_item->get_data( ).

  IF ls_item-netpr > 100000.
    " Expensive item: your own check or default value goes here
  ENDIF.
ENDMETHOD.
```

Check the exact interface in SE18 before you implement any BAdI: parameters differ between methods and sometimes between releases. Standard code calls classic BAdIs through `CL_EXITHANDLER=>GET_INSTANCE`, which is also a good place for a breakpoint when you're looking for them.

## New BAdIs: A Complete Example

Since SAP NetWeaver 7.0, BAdIs are part of the Enhancement Framework and of the ABAP language itself: `GET BADI` creates the BAdI object and `CALL BADI` calls its methods. SAP's [BAdI cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/35_BAdIs.md) describes the parts: an **enhancement spot** containing the **BAdI definition**, a **BAdI interface** that includes `IF_BADI_INTERFACE`, and **enhancement implementations** with implementing classes. The cheat sheet uses ADT; in SAP GUI the same objects are created in SE18 and SE19.

To see all parts working together, we make our bonus function module from Lesson 23 enhanceable, as SAP does with its own code. Another team can then add a company rule without touching `Z_CALCULATE_BONUS`.

### 1. Interface

```abap
INTERFACE zif_emp_bonus_rule PUBLIC.
  INTERFACES if_badi_interface.

  METHODS adjust_bonus_pct
    IMPORTING iv_rating    TYPE char1
    CHANGING  cv_bonus_pct TYPE zbonus_pct.
ENDINTERFACE.
```

### 2. Enhancement spot and BAdI

Create the enhancement spot `ZES_EMP_BONUS` and in it the BAdI `ZBADI_EMP_BONUS_RULE` with interface `ZIF_EMP_BONUS_RULE`, set to **multiple use**. With multiple use, several implementations can run one after another, or none at all, and the cheat sheet notes the price: methods may only have importing and changing parameters. Our interface follows that rule.

### 3. The call in the function module

Add this to `Z_CALCULATE_BONUS` after the loyalty calculation and before `ev_bonus` is computed:

```abap
  " Enhancement option: company-specific bonus rules
  DATA lo_bonus_rule TYPE REF TO zbadi_emp_bonus_rule.

  GET BADI lo_bonus_rule.
  CALL BADI lo_bonus_rule->adjust_bonus_pct
    EXPORTING
      iv_rating    = iv_rating
    CHANGING
      cv_bonus_pct = ev_bonus_pct.
```

The reference variable is typed with the **BAdI name**, not the interface. With no active implementation, the call simply does nothing.

### 4. An implementation

Create the enhancement implementation `ZEI_EMP_BONUS_CAP` for spot `ZES_EMP_BONUS`, add a BAdI implementation, and let it create the class:

```abap
CLASS zcl_emp_bonus_cap DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_badi_interface.
    INTERFACES zif_emp_bonus_rule.
ENDCLASS.

CLASS zcl_emp_bonus_cap IMPLEMENTATION.
  METHOD zif_emp_bonus_rule~adjust_bonus_pct.
    " Company policy: no bonus above 21 %
    IF cv_bonus_pct > 21.
      cv_bonus_pct = 21.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

Activate everything and run `z_call_bonus` from Lesson 23 again: Alice's 22.5 % becomes 21 %, so the bonus drops from 27,000.00 to 25,200.00 (illustrative; not executed). Deactivate the implementation and the old result is back.

New BAdIs can also have **filters** (`GET BADI ... FILTERS rating = iv_rating` then picks only matching implementations), a **fallback class** used when no implementation exists, and **single use**, where exactly one implementation runs and methods may return values. All of these are in the cheat sheet.

## The Enhancement Framework: Points and Sections

Where SAP provides no BAdI, the framework still offers places to add code.

**Explicit enhancements** are placed by SAP in its source code:

```abap
" In SAP code you'll see, for example:
ENHANCEMENT-POINT ep_name SPOTS spot_name.        " You can insert code here

ENHANCEMENT-SECTION es_name SPOTS spot_name.      " You can replace this block
  " SAP's original code
END-ENHANCEMENT-SECTION.
```

**Implicit enhancements** exist without SAP placing them: at the start and end of every program, include, subroutine, function module and method, and at the end of structure definitions. In SE38 or SE80 you show them with *Edit → Enhancement Operations → Show Implicit Enhancement Options*, then create an enhancement implementation at the point you need.

Implicit enhancements work almost anywhere, which is exactly why they're Level D in clean core: they depend on SAP's internal code staying the same, and nothing guarantees that.

## Finding the Right Enhancement

1. **Find the program.** Run the transaction, then *System → Status* shows the program and screen.
2. **Search for BAdIs.** Set a statement breakpoint on `GET BADI` (and a breakpoint in `CL_EXITHANDLER=>GET_INSTANCE` for classic BAdIs), run the transaction, and note each BAdI that's called near your target.
3. **Search for exits.** Search the program for `CALL CUSTOMER-FUNCTION` and check SMOD.
4. **Read the documentation** of each candidate in SE18 or SMOD: when is it called, and with which data?
5. **Only then** consider an explicit enhancement point, and an implicit enhancement as the last resort.

## What to Prefer

| Choice | Technique | Why | Clean core |
|---|---|---|---|
| 1 | Released BAdI or released API | Stable contract | A |
| 2 | Other new or classic BAdI, documented customer exit | Intended hook, but no formal stability promise | B or C, depending on the object |
| 3 | Explicit enhancement point or section | Placed by SAP, but in internal code | C |
| 4 | User exit, implicit enhancement | Works where nothing else does | D for implicit enhancements; user exits are modifications |
| 5 | Modification | Last resort | D |

The B/C split for BAdIs and exits depends on the object; SAP's [Cloudification Repository](https://github.com/SAP/abap-atc-cr-cv-s4hc) lists which classic objects it recommends.

## Common Mistakes

- **Modifying instead of enhancing.** Every upgrade turns into manual rework in SPAU.
- **Using an implicit enhancement when a BAdI exists nearby.** Search first.
- **Fat enhancements.** Call your own class from the exit or BAdI and keep the logic there, where you can test it.
- **No documentation.** Record why each enhancement exists and who asked for it; someone will need to remove it one day.

## Practice

**1.** Add a second implementation of `ZBADI_EMP_BONUS_RULE` that adds one percentage point for rating `A`. With both implementations active, what's Alice's bonus percentage?

<details><summary>Show answer</summary>

```abap
CLASS zcl_emp_bonus_star DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_badi_interface.
    INTERFACES zif_emp_bonus_rule.
ENDCLASS.

CLASS zcl_emp_bonus_star IMPLEMENTATION.
  METHOD zif_emp_bonus_rule~adjust_bonus_pct.
    IF iv_rating = 'A'.
      cv_bonus_pct = cv_bonus_pct + 1.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

It depends on the order: cap first gives 21 + 1 = 22 %; star first gives 23.5, capped to 21 %. With multiple use, don't rely on an order unless you've defined one. Here, the cleaner design is a single implementation that applies both rules in a fixed sequence.

</details>

**2.** Give `ZBADI_EMP_BONUS_RULE` a filter `RATING` so that each implementation can say which rating it handles. What changes in the call?

<details><summary>Show answer</summary>

Add the filter `RATING` (type character) to the BAdI definition, and a filter value in each implementation (for example `A` for `ZCL_EMP_BONUS_STAR`). Because the BAdI now has a filter, `GET BADI` must pass it:

```abap
  GET BADI lo_bonus_rule FILTERS rating = iv_rating.
  CALL BADI lo_bonus_rule->adjust_bonus_pct
    EXPORTING
      iv_rating    = iv_rating
    CHANGING
      cv_bonus_pct = ev_bonus_pct.
```

Only implementations whose filter value matches are called. The `iv_rating` parameter can stay; implementations without a filter condition may still need it.

</details>

**3.** A business user wants a check when a sales order is saved in VA02. List the steps you take before writing any code, in order.

<details><summary>Show answer</summary>

1. Confirm the system: in S/4HANA, check SAP Business Accelerator Hub and SE18 for a released BAdI first.
2. *System → Status* in VA02: main program `SAPMV45A`.
3. Debug a save with a statement breakpoint on `GET BADI` and a breakpoint in `CL_EXITHANDLER=>GET_INSTANCE`; note the BAdIs called during save.
4. Read their documentation in SE18. If one fits, implement it.
5. If none fits, look at the SD user exits in `MV45AFZZ` (`USEREXIT_SAVE_DOCUMENT_PREPARE`), knowing it's a modification.
6. Write the check in a class, call it from the chosen hook, and document the requirement.

</details>

## Key Takeaways

- Don't modify SAP code; every modification costs effort at every upgrade.
- User exits (FORMs in SAP includes) and customer exits (SMOD/CMOD) are older; you'll maintain many.
- Classic BAdIs: SE18/SE19 and generated `ZCL_IM_` classes. New BAdIs: enhancement spots, `GET BADI` and `CALL BADI`.
- Implicit enhancements work almost anywhere and are clean core Level D. Use them last.
- Keep enhancement code thin and delegate to your own classes.

## Next Lesson

You've worked through ABAP from orientation to production skills. In **Lesson 30: Top 20 ABAP Interview Questions**, we pull it together into the questions you'll be asked, with short answers and code.
