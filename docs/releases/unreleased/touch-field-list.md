Product: ExPivot
Kind: Added
Docs: expivot/layout#the-pivottable-fields-pane
ADR: 0700

The Field List works by touch: each field and entry has a grip (⠿), shown where the pointer is coarse, that a finger drags it by into an Area, between entries or back onto the list of fields, under every Chrome, and on a screen narrower than 600 px the pane is a surface of its own over the report; a React Chrome that draws its own Field List adds an element of the class `pivotGripClass` inside each dragged item.
