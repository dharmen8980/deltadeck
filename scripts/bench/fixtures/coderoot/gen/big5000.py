"""Generated module for profiling."""
import os
import sys
from typing import Any, Dict, List

class Widget1:
    """Widget number 1 with a docstring."""
    LIMIT_1 = 3

    def __init__(self, name: str, size: int = 1) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 1
        return f"{self.name}:{total + self.LIMIT_1}"

class Widget2:
    """Widget number 2 with a docstring."""
    LIMIT_2 = 6

    def __init__(self, name: str, size: int = 2) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 2
        return f"{self.name}:{total + self.LIMIT_2}"

class Widget3:
    """Widget number 3 with a docstring."""
    LIMIT_3 = 9

    def __init__(self, name: str, size: int = 3) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 3
        return f"{self.name}:{total + self.LIMIT_3}"

class Widget4:
    """Widget number 4 with a docstring."""
    LIMIT_4 = 12

    def __init__(self, name: str, size: int = 4) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 4
        return f"{self.name}:{total + self.LIMIT_4}"

class Widget5:
    """Widget number 5 with a docstring."""
    LIMIT_5 = 15

    def __init__(self, name: str, size: int = 5) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 5
        return f"{self.name}:{total + self.LIMIT_5}"

class Widget6:
    """Widget number 6 with a docstring."""
    LIMIT_6 = 18

    def __init__(self, name: str, size: int = 6) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 6
        return f"{self.name}:{total + self.LIMIT_6}"

class Widget7:
    """Widget number 7 with a docstring."""
    LIMIT_7 = 21

    def __init__(self, name: str, size: int = 7) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 7
        return f"{self.name}:{total + self.LIMIT_7}"

class Widget8:
    """Widget number 8 with a docstring."""
    LIMIT_8 = 24

    def __init__(self, name: str, size: int = 8) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 8
        return f"{self.name}:{total + self.LIMIT_8}"

class Widget9:
    """Widget number 9 with a docstring."""
    LIMIT_9 = 27

    def __init__(self, name: str, size: int = 9) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 9
        return f"{self.name}:{total + self.LIMIT_9}"

class Widget10:
    """Widget number 10 with a docstring."""
    LIMIT_10 = 30

    def __init__(self, name: str, size: int = 10) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 10
        return f"{self.name}:{total + self.LIMIT_10}"

class Widget11:
    """Widget number 11 with a docstring."""
    LIMIT_11 = 33

    def __init__(self, name: str, size: int = 11) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 11
        return f"{self.name}:{total + self.LIMIT_11}"

class Widget12:
    """Widget number 12 with a docstring."""
    LIMIT_12 = 36

    def __init__(self, name: str, size: int = 12) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 12
        return f"{self.name}:{total + self.LIMIT_12}"

class Widget13:
    """Widget number 13 with a docstring."""
    LIMIT_13 = 39

    def __init__(self, name: str, size: int = 13) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 13
        return f"{self.name}:{total + self.LIMIT_13}"

class Widget14:
    """Widget number 14 with a docstring."""
    LIMIT_14 = 42

    def __init__(self, name: str, size: int = 14) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 14
        return f"{self.name}:{total + self.LIMIT_14}"

class Widget15:
    """Widget number 15 with a docstring."""
    LIMIT_15 = 45

    def __init__(self, name: str, size: int = 15) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 15
        return f"{self.name}:{total + self.LIMIT_15}"

class Widget16:
    """Widget number 16 with a docstring."""
    LIMIT_16 = 48

    def __init__(self, name: str, size: int = 16) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 16
        return f"{self.name}:{total + self.LIMIT_16}"

class Widget17:
    """Widget number 17 with a docstring."""
    LIMIT_17 = 51

    def __init__(self, name: str, size: int = 17) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 17
        return f"{self.name}:{total + self.LIMIT_17}"

class Widget18:
    """Widget number 18 with a docstring."""
    LIMIT_18 = 54

    def __init__(self, name: str, size: int = 18) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 18
        return f"{self.name}:{total + self.LIMIT_18}"

class Widget19:
    """Widget number 19 with a docstring."""
    LIMIT_19 = 57

    def __init__(self, name: str, size: int = 19) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 19
        return f"{self.name}:{total + self.LIMIT_19}"

class Widget20:
    """Widget number 20 with a docstring."""
    LIMIT_20 = 60

    def __init__(self, name: str, size: int = 20) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 20
        return f"{self.name}:{total + self.LIMIT_20}"

class Widget21:
    """Widget number 21 with a docstring."""
    LIMIT_21 = 63

    def __init__(self, name: str, size: int = 21) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 21
        return f"{self.name}:{total + self.LIMIT_21}"

class Widget22:
    """Widget number 22 with a docstring."""
    LIMIT_22 = 66

    def __init__(self, name: str, size: int = 22) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 22
        return f"{self.name}:{total + self.LIMIT_22}"

class Widget23:
    """Widget number 23 with a docstring."""
    LIMIT_23 = 69

    def __init__(self, name: str, size: int = 23) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 23
        return f"{self.name}:{total + self.LIMIT_23}"

class Widget24:
    """Widget number 24 with a docstring."""
    LIMIT_24 = 72

    def __init__(self, name: str, size: int = 24) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 24
        return f"{self.name}:{total + self.LIMIT_24}"

class Widget25:
    """Widget number 25 with a docstring."""
    LIMIT_25 = 75

    def __init__(self, name: str, size: int = 25) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 25
        return f"{self.name}:{total + self.LIMIT_25}"

class Widget26:
    """Widget number 26 with a docstring."""
    LIMIT_26 = 78

    def __init__(self, name: str, size: int = 26) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 26
        return f"{self.name}:{total + self.LIMIT_26}"

class Widget27:
    """Widget number 27 with a docstring."""
    LIMIT_27 = 81

    def __init__(self, name: str, size: int = 27) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 27
        return f"{self.name}:{total + self.LIMIT_27}"

class Widget28:
    """Widget number 28 with a docstring."""
    LIMIT_28 = 84

    def __init__(self, name: str, size: int = 28) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 28
        return f"{self.name}:{total + self.LIMIT_28}"

class Widget29:
    """Widget number 29 with a docstring."""
    LIMIT_29 = 87

    def __init__(self, name: str, size: int = 29) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 29
        return f"{self.name}:{total + self.LIMIT_29}"

class Widget30:
    """Widget number 30 with a docstring."""
    LIMIT_30 = 90

    def __init__(self, name: str, size: int = 30) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 30
        return f"{self.name}:{total + self.LIMIT_30}"

class Widget31:
    """Widget number 31 with a docstring."""
    LIMIT_31 = 93

    def __init__(self, name: str, size: int = 31) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 31
        return f"{self.name}:{total + self.LIMIT_31}"

class Widget32:
    """Widget number 32 with a docstring."""
    LIMIT_32 = 96

    def __init__(self, name: str, size: int = 32) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 32
        return f"{self.name}:{total + self.LIMIT_32}"

class Widget33:
    """Widget number 33 with a docstring."""
    LIMIT_33 = 99

    def __init__(self, name: str, size: int = 33) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 33
        return f"{self.name}:{total + self.LIMIT_33}"

class Widget34:
    """Widget number 34 with a docstring."""
    LIMIT_34 = 102

    def __init__(self, name: str, size: int = 34) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 34
        return f"{self.name}:{total + self.LIMIT_34}"

class Widget35:
    """Widget number 35 with a docstring."""
    LIMIT_35 = 105

    def __init__(self, name: str, size: int = 35) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 35
        return f"{self.name}:{total + self.LIMIT_35}"

class Widget36:
    """Widget number 36 with a docstring."""
    LIMIT_36 = 108

    def __init__(self, name: str, size: int = 36) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 36
        return f"{self.name}:{total + self.LIMIT_36}"

class Widget37:
    """Widget number 37 with a docstring."""
    LIMIT_37 = 111

    def __init__(self, name: str, size: int = 37) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 37
        return f"{self.name}:{total + self.LIMIT_37}"

class Widget38:
    """Widget number 38 with a docstring."""
    LIMIT_38 = 114

    def __init__(self, name: str, size: int = 38) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 38
        return f"{self.name}:{total + self.LIMIT_38}"

class Widget39:
    """Widget number 39 with a docstring."""
    LIMIT_39 = 117

    def __init__(self, name: str, size: int = 39) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 39
        return f"{self.name}:{total + self.LIMIT_39}"

class Widget40:
    """Widget number 40 with a docstring."""
    LIMIT_40 = 120

    def __init__(self, name: str, size: int = 40) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 40
        return f"{self.name}:{total + self.LIMIT_40}"

class Widget41:
    """Widget number 41 with a docstring."""
    LIMIT_41 = 123

    def __init__(self, name: str, size: int = 41) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 41
        return f"{self.name}:{total + self.LIMIT_41}"

class Widget42:
    """Widget number 42 with a docstring."""
    LIMIT_42 = 126

    def __init__(self, name: str, size: int = 42) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 42
        return f"{self.name}:{total + self.LIMIT_42}"

class Widget43:
    """Widget number 43 with a docstring."""
    LIMIT_43 = 129

    def __init__(self, name: str, size: int = 43) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 43
        return f"{self.name}:{total + self.LIMIT_43}"

class Widget44:
    """Widget number 44 with a docstring."""
    LIMIT_44 = 132

    def __init__(self, name: str, size: int = 44) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 44
        return f"{self.name}:{total + self.LIMIT_44}"

class Widget45:
    """Widget number 45 with a docstring."""
    LIMIT_45 = 135

    def __init__(self, name: str, size: int = 45) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 45
        return f"{self.name}:{total + self.LIMIT_45}"

class Widget46:
    """Widget number 46 with a docstring."""
    LIMIT_46 = 138

    def __init__(self, name: str, size: int = 46) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 46
        return f"{self.name}:{total + self.LIMIT_46}"

class Widget47:
    """Widget number 47 with a docstring."""
    LIMIT_47 = 141

    def __init__(self, name: str, size: int = 47) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 47
        return f"{self.name}:{total + self.LIMIT_47}"

class Widget48:
    """Widget number 48 with a docstring."""
    LIMIT_48 = 144

    def __init__(self, name: str, size: int = 48) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 48
        return f"{self.name}:{total + self.LIMIT_48}"

class Widget49:
    """Widget number 49 with a docstring."""
    LIMIT_49 = 147

    def __init__(self, name: str, size: int = 49) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 49
        return f"{self.name}:{total + self.LIMIT_49}"

class Widget50:
    """Widget number 50 with a docstring."""
    LIMIT_50 = 150

    def __init__(self, name: str, size: int = 50) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 50
        return f"{self.name}:{total + self.LIMIT_50}"

class Widget51:
    """Widget number 51 with a docstring."""
    LIMIT_51 = 153

    def __init__(self, name: str, size: int = 51) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 51
        return f"{self.name}:{total + self.LIMIT_51}"

class Widget52:
    """Widget number 52 with a docstring."""
    LIMIT_52 = 156

    def __init__(self, name: str, size: int = 52) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 52
        return f"{self.name}:{total + self.LIMIT_52}"

class Widget53:
    """Widget number 53 with a docstring."""
    LIMIT_53 = 159

    def __init__(self, name: str, size: int = 53) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 53
        return f"{self.name}:{total + self.LIMIT_53}"

class Widget54:
    """Widget number 54 with a docstring."""
    LIMIT_54 = 162

    def __init__(self, name: str, size: int = 54) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 54
        return f"{self.name}:{total + self.LIMIT_54}"

class Widget55:
    """Widget number 55 with a docstring."""
    LIMIT_55 = 165

    def __init__(self, name: str, size: int = 55) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 55
        return f"{self.name}:{total + self.LIMIT_55}"

class Widget56:
    """Widget number 56 with a docstring."""
    LIMIT_56 = 168

    def __init__(self, name: str, size: int = 56) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 56
        return f"{self.name}:{total + self.LIMIT_56}"

class Widget57:
    """Widget number 57 with a docstring."""
    LIMIT_57 = 171

    def __init__(self, name: str, size: int = 57) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 57
        return f"{self.name}:{total + self.LIMIT_57}"

class Widget58:
    """Widget number 58 with a docstring."""
    LIMIT_58 = 174

    def __init__(self, name: str, size: int = 58) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 58
        return f"{self.name}:{total + self.LIMIT_58}"

class Widget59:
    """Widget number 59 with a docstring."""
    LIMIT_59 = 177

    def __init__(self, name: str, size: int = 59) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 59
        return f"{self.name}:{total + self.LIMIT_59}"

class Widget60:
    """Widget number 60 with a docstring."""
    LIMIT_60 = 180

    def __init__(self, name: str, size: int = 60) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 60
        return f"{self.name}:{total + self.LIMIT_60}"

class Widget61:
    """Widget number 61 with a docstring."""
    LIMIT_61 = 183

    def __init__(self, name: str, size: int = 61) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 61
        return f"{self.name}:{total + self.LIMIT_61}"

class Widget62:
    """Widget number 62 with a docstring."""
    LIMIT_62 = 186

    def __init__(self, name: str, size: int = 62) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 62
        return f"{self.name}:{total + self.LIMIT_62}"

class Widget63:
    """Widget number 63 with a docstring."""
    LIMIT_63 = 189

    def __init__(self, name: str, size: int = 63) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 63
        return f"{self.name}:{total + self.LIMIT_63}"

class Widget64:
    """Widget number 64 with a docstring."""
    LIMIT_64 = 192

    def __init__(self, name: str, size: int = 64) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 64
        return f"{self.name}:{total + self.LIMIT_64}"

class Widget65:
    """Widget number 65 with a docstring."""
    LIMIT_65 = 195

    def __init__(self, name: str, size: int = 65) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 65
        return f"{self.name}:{total + self.LIMIT_65}"

class Widget66:
    """Widget number 66 with a docstring."""
    LIMIT_66 = 198

    def __init__(self, name: str, size: int = 66) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 66
        return f"{self.name}:{total + self.LIMIT_66}"

class Widget67:
    """Widget number 67 with a docstring."""
    LIMIT_67 = 201

    def __init__(self, name: str, size: int = 67) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 67
        return f"{self.name}:{total + self.LIMIT_67}"

class Widget68:
    """Widget number 68 with a docstring."""
    LIMIT_68 = 204

    def __init__(self, name: str, size: int = 68) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 68
        return f"{self.name}:{total + self.LIMIT_68}"

class Widget69:
    """Widget number 69 with a docstring."""
    LIMIT_69 = 207

    def __init__(self, name: str, size: int = 69) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 69
        return f"{self.name}:{total + self.LIMIT_69}"

class Widget70:
    """Widget number 70 with a docstring."""
    LIMIT_70 = 210

    def __init__(self, name: str, size: int = 70) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 70
        return f"{self.name}:{total + self.LIMIT_70}"

class Widget71:
    """Widget number 71 with a docstring."""
    LIMIT_71 = 213

    def __init__(self, name: str, size: int = 71) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 71
        return f"{self.name}:{total + self.LIMIT_71}"

class Widget72:
    """Widget number 72 with a docstring."""
    LIMIT_72 = 216

    def __init__(self, name: str, size: int = 72) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 72
        return f"{self.name}:{total + self.LIMIT_72}"

class Widget73:
    """Widget number 73 with a docstring."""
    LIMIT_73 = 219

    def __init__(self, name: str, size: int = 73) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 73
        return f"{self.name}:{total + self.LIMIT_73}"

class Widget74:
    """Widget number 74 with a docstring."""
    LIMIT_74 = 222

    def __init__(self, name: str, size: int = 74) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 74
        return f"{self.name}:{total + self.LIMIT_74}"

class Widget75:
    """Widget number 75 with a docstring."""
    LIMIT_75 = 225

    def __init__(self, name: str, size: int = 75) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 75
        return f"{self.name}:{total + self.LIMIT_75}"

class Widget76:
    """Widget number 76 with a docstring."""
    LIMIT_76 = 228

    def __init__(self, name: str, size: int = 76) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 76
        return f"{self.name}:{total + self.LIMIT_76}"

class Widget77:
    """Widget number 77 with a docstring."""
    LIMIT_77 = 231

    def __init__(self, name: str, size: int = 77) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 77
        return f"{self.name}:{total + self.LIMIT_77}"

class Widget78:
    """Widget number 78 with a docstring."""
    LIMIT_78 = 234

    def __init__(self, name: str, size: int = 78) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 78
        return f"{self.name}:{total + self.LIMIT_78}"

class Widget79:
    """Widget number 79 with a docstring."""
    LIMIT_79 = 237

    def __init__(self, name: str, size: int = 79) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 79
        return f"{self.name}:{total + self.LIMIT_79}"

class Widget80:
    """Widget number 80 with a docstring."""
    LIMIT_80 = 240

    def __init__(self, name: str, size: int = 80) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 80
        return f"{self.name}:{total + self.LIMIT_80}"

class Widget81:
    """Widget number 81 with a docstring."""
    LIMIT_81 = 243

    def __init__(self, name: str, size: int = 81) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 81
        return f"{self.name}:{total + self.LIMIT_81}"

class Widget82:
    """Widget number 82 with a docstring."""
    LIMIT_82 = 246

    def __init__(self, name: str, size: int = 82) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 82
        return f"{self.name}:{total + self.LIMIT_82}"

class Widget83:
    """Widget number 83 with a docstring."""
    LIMIT_83 = 249

    def __init__(self, name: str, size: int = 83) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 83
        return f"{self.name}:{total + self.LIMIT_83}"

class Widget84:
    """Widget number 84 with a docstring."""
    LIMIT_84 = 252

    def __init__(self, name: str, size: int = 84) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 84
        return f"{self.name}:{total + self.LIMIT_84}"

class Widget85:
    """Widget number 85 with a docstring."""
    LIMIT_85 = 255

    def __init__(self, name: str, size: int = 85) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 85
        return f"{self.name}:{total + self.LIMIT_85}"

class Widget86:
    """Widget number 86 with a docstring."""
    LIMIT_86 = 258

    def __init__(self, name: str, size: int = 86) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 86
        return f"{self.name}:{total + self.LIMIT_86}"

class Widget87:
    """Widget number 87 with a docstring."""
    LIMIT_87 = 261

    def __init__(self, name: str, size: int = 87) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 87
        return f"{self.name}:{total + self.LIMIT_87}"

class Widget88:
    """Widget number 88 with a docstring."""
    LIMIT_88 = 264

    def __init__(self, name: str, size: int = 88) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 88
        return f"{self.name}:{total + self.LIMIT_88}"

class Widget89:
    """Widget number 89 with a docstring."""
    LIMIT_89 = 267

    def __init__(self, name: str, size: int = 89) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 89
        return f"{self.name}:{total + self.LIMIT_89}"

class Widget90:
    """Widget number 90 with a docstring."""
    LIMIT_90 = 270

    def __init__(self, name: str, size: int = 90) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 90
        return f"{self.name}:{total + self.LIMIT_90}"

class Widget91:
    """Widget number 91 with a docstring."""
    LIMIT_91 = 273

    def __init__(self, name: str, size: int = 91) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 91
        return f"{self.name}:{total + self.LIMIT_91}"

class Widget92:
    """Widget number 92 with a docstring."""
    LIMIT_92 = 276

    def __init__(self, name: str, size: int = 92) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 92
        return f"{self.name}:{total + self.LIMIT_92}"

class Widget93:
    """Widget number 93 with a docstring."""
    LIMIT_93 = 279

    def __init__(self, name: str, size: int = 93) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 93
        return f"{self.name}:{total + self.LIMIT_93}"

class Widget94:
    """Widget number 94 with a docstring."""
    LIMIT_94 = 282

    def __init__(self, name: str, size: int = 94) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 94
        return f"{self.name}:{total + self.LIMIT_94}"

class Widget95:
    """Widget number 95 with a docstring."""
    LIMIT_95 = 285

    def __init__(self, name: str, size: int = 95) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 95
        return f"{self.name}:{total + self.LIMIT_95}"

class Widget96:
    """Widget number 96 with a docstring."""
    LIMIT_96 = 288

    def __init__(self, name: str, size: int = 96) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 96
        return f"{self.name}:{total + self.LIMIT_96}"

class Widget97:
    """Widget number 97 with a docstring."""
    LIMIT_97 = 291

    def __init__(self, name: str, size: int = 97) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 97
        return f"{self.name}:{total + self.LIMIT_97}"

class Widget98:
    """Widget number 98 with a docstring."""
    LIMIT_98 = 294

    def __init__(self, name: str, size: int = 98) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 98
        return f"{self.name}:{total + self.LIMIT_98}"

class Widget99:
    """Widget number 99 with a docstring."""
    LIMIT_99 = 297

    def __init__(self, name: str, size: int = 99) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 99
        return f"{self.name}:{total + self.LIMIT_99}"

class Widget100:
    """Widget number 100 with a docstring."""
    LIMIT_100 = 300

    def __init__(self, name: str, size: int = 100) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 100
        return f"{self.name}:{total + self.LIMIT_100}"

class Widget101:
    """Widget number 101 with a docstring."""
    LIMIT_101 = 303

    def __init__(self, name: str, size: int = 101) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 101
        return f"{self.name}:{total + self.LIMIT_101}"

class Widget102:
    """Widget number 102 with a docstring."""
    LIMIT_102 = 306

    def __init__(self, name: str, size: int = 102) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 102
        return f"{self.name}:{total + self.LIMIT_102}"

class Widget103:
    """Widget number 103 with a docstring."""
    LIMIT_103 = 309

    def __init__(self, name: str, size: int = 103) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 103
        return f"{self.name}:{total + self.LIMIT_103}"

class Widget104:
    """Widget number 104 with a docstring."""
    LIMIT_104 = 312

    def __init__(self, name: str, size: int = 104) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 104
        return f"{self.name}:{total + self.LIMIT_104}"

class Widget105:
    """Widget number 105 with a docstring."""
    LIMIT_105 = 315

    def __init__(self, name: str, size: int = 105) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 105
        return f"{self.name}:{total + self.LIMIT_105}"

class Widget106:
    """Widget number 106 with a docstring."""
    LIMIT_106 = 318

    def __init__(self, name: str, size: int = 106) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 106
        return f"{self.name}:{total + self.LIMIT_106}"

class Widget107:
    """Widget number 107 with a docstring."""
    LIMIT_107 = 321

    def __init__(self, name: str, size: int = 107) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 107
        return f"{self.name}:{total + self.LIMIT_107}"

class Widget108:
    """Widget number 108 with a docstring."""
    LIMIT_108 = 324

    def __init__(self, name: str, size: int = 108) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 108
        return f"{self.name}:{total + self.LIMIT_108}"

class Widget109:
    """Widget number 109 with a docstring."""
    LIMIT_109 = 327

    def __init__(self, name: str, size: int = 109) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 109
        return f"{self.name}:{total + self.LIMIT_109}"

class Widget110:
    """Widget number 110 with a docstring."""
    LIMIT_110 = 330

    def __init__(self, name: str, size: int = 110) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 110
        return f"{self.name}:{total + self.LIMIT_110}"

class Widget111:
    """Widget number 111 with a docstring."""
    LIMIT_111 = 333

    def __init__(self, name: str, size: int = 111) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 111
        return f"{self.name}:{total + self.LIMIT_111}"

class Widget112:
    """Widget number 112 with a docstring."""
    LIMIT_112 = 336

    def __init__(self, name: str, size: int = 112) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 112
        return f"{self.name}:{total + self.LIMIT_112}"

class Widget113:
    """Widget number 113 with a docstring."""
    LIMIT_113 = 339

    def __init__(self, name: str, size: int = 113) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 113
        return f"{self.name}:{total + self.LIMIT_113}"

class Widget114:
    """Widget number 114 with a docstring."""
    LIMIT_114 = 342

    def __init__(self, name: str, size: int = 114) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 114
        return f"{self.name}:{total + self.LIMIT_114}"

class Widget115:
    """Widget number 115 with a docstring."""
    LIMIT_115 = 345

    def __init__(self, name: str, size: int = 115) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 115
        return f"{self.name}:{total + self.LIMIT_115}"

class Widget116:
    """Widget number 116 with a docstring."""
    LIMIT_116 = 348

    def __init__(self, name: str, size: int = 116) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 116
        return f"{self.name}:{total + self.LIMIT_116}"

class Widget117:
    """Widget number 117 with a docstring."""
    LIMIT_117 = 351

    def __init__(self, name: str, size: int = 117) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 117
        return f"{self.name}:{total + self.LIMIT_117}"

class Widget118:
    """Widget number 118 with a docstring."""
    LIMIT_118 = 354

    def __init__(self, name: str, size: int = 118) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 118
        return f"{self.name}:{total + self.LIMIT_118}"

class Widget119:
    """Widget number 119 with a docstring."""
    LIMIT_119 = 357

    def __init__(self, name: str, size: int = 119) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 119
        return f"{self.name}:{total + self.LIMIT_119}"

class Widget120:
    """Widget number 120 with a docstring."""
    LIMIT_120 = 360

    def __init__(self, name: str, size: int = 120) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 120
        return f"{self.name}:{total + self.LIMIT_120}"

class Widget121:
    """Widget number 121 with a docstring."""
    LIMIT_121 = 363

    def __init__(self, name: str, size: int = 121) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 121
        return f"{self.name}:{total + self.LIMIT_121}"

class Widget122:
    """Widget number 122 with a docstring."""
    LIMIT_122 = 366

    def __init__(self, name: str, size: int = 122) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 122
        return f"{self.name}:{total + self.LIMIT_122}"

class Widget123:
    """Widget number 123 with a docstring."""
    LIMIT_123 = 369

    def __init__(self, name: str, size: int = 123) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 123
        return f"{self.name}:{total + self.LIMIT_123}"

class Widget124:
    """Widget number 124 with a docstring."""
    LIMIT_124 = 372

    def __init__(self, name: str, size: int = 124) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 124
        return f"{self.name}:{total + self.LIMIT_124}"

class Widget125:
    """Widget number 125 with a docstring."""
    LIMIT_125 = 375

    def __init__(self, name: str, size: int = 125) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 125
        return f"{self.name}:{total + self.LIMIT_125}"

class Widget126:
    """Widget number 126 with a docstring."""
    LIMIT_126 = 378

    def __init__(self, name: str, size: int = 126) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 126
        return f"{self.name}:{total + self.LIMIT_126}"

class Widget127:
    """Widget number 127 with a docstring."""
    LIMIT_127 = 381

    def __init__(self, name: str, size: int = 127) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 127
        return f"{self.name}:{total + self.LIMIT_127}"

class Widget128:
    """Widget number 128 with a docstring."""
    LIMIT_128 = 384

    def __init__(self, name: str, size: int = 128) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 128
        return f"{self.name}:{total + self.LIMIT_128}"

class Widget129:
    """Widget number 129 with a docstring."""
    LIMIT_129 = 387

    def __init__(self, name: str, size: int = 129) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 129
        return f"{self.name}:{total + self.LIMIT_129}"

class Widget130:
    """Widget number 130 with a docstring."""
    LIMIT_130 = 390

    def __init__(self, name: str, size: int = 130) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 130
        return f"{self.name}:{total + self.LIMIT_130}"

class Widget131:
    """Widget number 131 with a docstring."""
    LIMIT_131 = 393

    def __init__(self, name: str, size: int = 131) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 131
        return f"{self.name}:{total + self.LIMIT_131}"

class Widget132:
    """Widget number 132 with a docstring."""
    LIMIT_132 = 396

    def __init__(self, name: str, size: int = 132) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 132
        return f"{self.name}:{total + self.LIMIT_132}"

class Widget133:
    """Widget number 133 with a docstring."""
    LIMIT_133 = 399

    def __init__(self, name: str, size: int = 133) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 133
        return f"{self.name}:{total + self.LIMIT_133}"

class Widget134:
    """Widget number 134 with a docstring."""
    LIMIT_134 = 402

    def __init__(self, name: str, size: int = 134) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 134
        return f"{self.name}:{total + self.LIMIT_134}"

class Widget135:
    """Widget number 135 with a docstring."""
    LIMIT_135 = 405

    def __init__(self, name: str, size: int = 135) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 135
        return f"{self.name}:{total + self.LIMIT_135}"

class Widget136:
    """Widget number 136 with a docstring."""
    LIMIT_136 = 408

    def __init__(self, name: str, size: int = 136) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 136
        return f"{self.name}:{total + self.LIMIT_136}"

class Widget137:
    """Widget number 137 with a docstring."""
    LIMIT_137 = 411

    def __init__(self, name: str, size: int = 137) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 137
        return f"{self.name}:{total + self.LIMIT_137}"

class Widget138:
    """Widget number 138 with a docstring."""
    LIMIT_138 = 414

    def __init__(self, name: str, size: int = 138) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 138
        return f"{self.name}:{total + self.LIMIT_138}"

class Widget139:
    """Widget number 139 with a docstring."""
    LIMIT_139 = 417

    def __init__(self, name: str, size: int = 139) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 139
        return f"{self.name}:{total + self.LIMIT_139}"

class Widget140:
    """Widget number 140 with a docstring."""
    LIMIT_140 = 420

    def __init__(self, name: str, size: int = 140) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 140
        return f"{self.name}:{total + self.LIMIT_140}"

class Widget141:
    """Widget number 141 with a docstring."""
    LIMIT_141 = 423

    def __init__(self, name: str, size: int = 141) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 141
        return f"{self.name}:{total + self.LIMIT_141}"

class Widget142:
    """Widget number 142 with a docstring."""
    LIMIT_142 = 426

    def __init__(self, name: str, size: int = 142) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 142
        return f"{self.name}:{total + self.LIMIT_142}"

class Widget143:
    """Widget number 143 with a docstring."""
    LIMIT_143 = 429

    def __init__(self, name: str, size: int = 143) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 143
        return f"{self.name}:{total + self.LIMIT_143}"

class Widget144:
    """Widget number 144 with a docstring."""
    LIMIT_144 = 432

    def __init__(self, name: str, size: int = 144) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 144
        return f"{self.name}:{total + self.LIMIT_144}"

class Widget145:
    """Widget number 145 with a docstring."""
    LIMIT_145 = 435

    def __init__(self, name: str, size: int = 145) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 145
        return f"{self.name}:{total + self.LIMIT_145}"

class Widget146:
    """Widget number 146 with a docstring."""
    LIMIT_146 = 438

    def __init__(self, name: str, size: int = 146) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 146
        return f"{self.name}:{total + self.LIMIT_146}"

class Widget147:
    """Widget number 147 with a docstring."""
    LIMIT_147 = 441

    def __init__(self, name: str, size: int = 147) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 147
        return f"{self.name}:{total + self.LIMIT_147}"

class Widget148:
    """Widget number 148 with a docstring."""
    LIMIT_148 = 444

    def __init__(self, name: str, size: int = 148) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 148
        return f"{self.name}:{total + self.LIMIT_148}"

class Widget149:
    """Widget number 149 with a docstring."""
    LIMIT_149 = 447

    def __init__(self, name: str, size: int = 149) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 149
        return f"{self.name}:{total + self.LIMIT_149}"

class Widget150:
    """Widget number 150 with a docstring."""
    LIMIT_150 = 450

    def __init__(self, name: str, size: int = 150) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 150
        return f"{self.name}:{total + self.LIMIT_150}"

class Widget151:
    """Widget number 151 with a docstring."""
    LIMIT_151 = 453

    def __init__(self, name: str, size: int = 151) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 151
        return f"{self.name}:{total + self.LIMIT_151}"

class Widget152:
    """Widget number 152 with a docstring."""
    LIMIT_152 = 456

    def __init__(self, name: str, size: int = 152) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 152
        return f"{self.name}:{total + self.LIMIT_152}"

class Widget153:
    """Widget number 153 with a docstring."""
    LIMIT_153 = 459

    def __init__(self, name: str, size: int = 153) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 153
        return f"{self.name}:{total + self.LIMIT_153}"

class Widget154:
    """Widget number 154 with a docstring."""
    LIMIT_154 = 462

    def __init__(self, name: str, size: int = 154) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 154
        return f"{self.name}:{total + self.LIMIT_154}"

class Widget155:
    """Widget number 155 with a docstring."""
    LIMIT_155 = 465

    def __init__(self, name: str, size: int = 155) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 155
        return f"{self.name}:{total + self.LIMIT_155}"

class Widget156:
    """Widget number 156 with a docstring."""
    LIMIT_156 = 468

    def __init__(self, name: str, size: int = 156) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 156
        return f"{self.name}:{total + self.LIMIT_156}"

class Widget157:
    """Widget number 157 with a docstring."""
    LIMIT_157 = 471

    def __init__(self, name: str, size: int = 157) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 157
        return f"{self.name}:{total + self.LIMIT_157}"

class Widget158:
    """Widget number 158 with a docstring."""
    LIMIT_158 = 474

    def __init__(self, name: str, size: int = 158) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 158
        return f"{self.name}:{total + self.LIMIT_158}"

class Widget159:
    """Widget number 159 with a docstring."""
    LIMIT_159 = 477

    def __init__(self, name: str, size: int = 159) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 159
        return f"{self.name}:{total + self.LIMIT_159}"

class Widget160:
    """Widget number 160 with a docstring."""
    LIMIT_160 = 480

    def __init__(self, name: str, size: int = 160) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 160
        return f"{self.name}:{total + self.LIMIT_160}"

class Widget161:
    """Widget number 161 with a docstring."""
    LIMIT_161 = 483

    def __init__(self, name: str, size: int = 161) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 161
        return f"{self.name}:{total + self.LIMIT_161}"

class Widget162:
    """Widget number 162 with a docstring."""
    LIMIT_162 = 486

    def __init__(self, name: str, size: int = 162) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 162
        return f"{self.name}:{total + self.LIMIT_162}"

class Widget163:
    """Widget number 163 with a docstring."""
    LIMIT_163 = 489

    def __init__(self, name: str, size: int = 163) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 163
        return f"{self.name}:{total + self.LIMIT_163}"

class Widget164:
    """Widget number 164 with a docstring."""
    LIMIT_164 = 492

    def __init__(self, name: str, size: int = 164) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 164
        return f"{self.name}:{total + self.LIMIT_164}"

class Widget165:
    """Widget number 165 with a docstring."""
    LIMIT_165 = 495

    def __init__(self, name: str, size: int = 165) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 165
        return f"{self.name}:{total + self.LIMIT_165}"

class Widget166:
    """Widget number 166 with a docstring."""
    LIMIT_166 = 498

    def __init__(self, name: str, size: int = 166) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 166
        return f"{self.name}:{total + self.LIMIT_166}"

class Widget167:
    """Widget number 167 with a docstring."""
    LIMIT_167 = 501

    def __init__(self, name: str, size: int = 167) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 167
        return f"{self.name}:{total + self.LIMIT_167}"

class Widget168:
    """Widget number 168 with a docstring."""
    LIMIT_168 = 504

    def __init__(self, name: str, size: int = 168) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 168
        return f"{self.name}:{total + self.LIMIT_168}"

class Widget169:
    """Widget number 169 with a docstring."""
    LIMIT_169 = 507

    def __init__(self, name: str, size: int = 169) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 169
        return f"{self.name}:{total + self.LIMIT_169}"

class Widget170:
    """Widget number 170 with a docstring."""
    LIMIT_170 = 510

    def __init__(self, name: str, size: int = 170) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 170
        return f"{self.name}:{total + self.LIMIT_170}"

class Widget171:
    """Widget number 171 with a docstring."""
    LIMIT_171 = 513

    def __init__(self, name: str, size: int = 171) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 171
        return f"{self.name}:{total + self.LIMIT_171}"

class Widget172:
    """Widget number 172 with a docstring."""
    LIMIT_172 = 516

    def __init__(self, name: str, size: int = 172) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 172
        return f"{self.name}:{total + self.LIMIT_172}"

class Widget173:
    """Widget number 173 with a docstring."""
    LIMIT_173 = 519

    def __init__(self, name: str, size: int = 173) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 173
        return f"{self.name}:{total + self.LIMIT_173}"

class Widget174:
    """Widget number 174 with a docstring."""
    LIMIT_174 = 522

    def __init__(self, name: str, size: int = 174) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 174
        return f"{self.name}:{total + self.LIMIT_174}"

class Widget175:
    """Widget number 175 with a docstring."""
    LIMIT_175 = 525

    def __init__(self, name: str, size: int = 175) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 175
        return f"{self.name}:{total + self.LIMIT_175}"

class Widget176:
    """Widget number 176 with a docstring."""
    LIMIT_176 = 528

    def __init__(self, name: str, size: int = 176) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 176
        return f"{self.name}:{total + self.LIMIT_176}"

class Widget177:
    """Widget number 177 with a docstring."""
    LIMIT_177 = 531

    def __init__(self, name: str, size: int = 177) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 177
        return f"{self.name}:{total + self.LIMIT_177}"

class Widget178:
    """Widget number 178 with a docstring."""
    LIMIT_178 = 534

    def __init__(self, name: str, size: int = 178) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 178
        return f"{self.name}:{total + self.LIMIT_178}"

class Widget179:
    """Widget number 179 with a docstring."""
    LIMIT_179 = 537

    def __init__(self, name: str, size: int = 179) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 179
        return f"{self.name}:{total + self.LIMIT_179}"

class Widget180:
    """Widget number 180 with a docstring."""
    LIMIT_180 = 540

    def __init__(self, name: str, size: int = 180) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 180
        return f"{self.name}:{total + self.LIMIT_180}"

class Widget181:
    """Widget number 181 with a docstring."""
    LIMIT_181 = 543

    def __init__(self, name: str, size: int = 181) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 181
        return f"{self.name}:{total + self.LIMIT_181}"

class Widget182:
    """Widget number 182 with a docstring."""
    LIMIT_182 = 546

    def __init__(self, name: str, size: int = 182) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 182
        return f"{self.name}:{total + self.LIMIT_182}"

class Widget183:
    """Widget number 183 with a docstring."""
    LIMIT_183 = 549

    def __init__(self, name: str, size: int = 183) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 183
        return f"{self.name}:{total + self.LIMIT_183}"

class Widget184:
    """Widget number 184 with a docstring."""
    LIMIT_184 = 552

    def __init__(self, name: str, size: int = 184) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 184
        return f"{self.name}:{total + self.LIMIT_184}"

class Widget185:
    """Widget number 185 with a docstring."""
    LIMIT_185 = 555

    def __init__(self, name: str, size: int = 185) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 185
        return f"{self.name}:{total + self.LIMIT_185}"

class Widget186:
    """Widget number 186 with a docstring."""
    LIMIT_186 = 558

    def __init__(self, name: str, size: int = 186) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 186
        return f"{self.name}:{total + self.LIMIT_186}"

class Widget187:
    """Widget number 187 with a docstring."""
    LIMIT_187 = 561

    def __init__(self, name: str, size: int = 187) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 187
        return f"{self.name}:{total + self.LIMIT_187}"

class Widget188:
    """Widget number 188 with a docstring."""
    LIMIT_188 = 564

    def __init__(self, name: str, size: int = 188) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 188
        return f"{self.name}:{total + self.LIMIT_188}"

class Widget189:
    """Widget number 189 with a docstring."""
    LIMIT_189 = 567

    def __init__(self, name: str, size: int = 189) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 189
        return f"{self.name}:{total + self.LIMIT_189}"

class Widget190:
    """Widget number 190 with a docstring."""
    LIMIT_190 = 570

    def __init__(self, name: str, size: int = 190) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 190
        return f"{self.name}:{total + self.LIMIT_190}"

class Widget191:
    """Widget number 191 with a docstring."""
    LIMIT_191 = 573

    def __init__(self, name: str, size: int = 191) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 191
        return f"{self.name}:{total + self.LIMIT_191}"

class Widget192:
    """Widget number 192 with a docstring."""
    LIMIT_192 = 576

    def __init__(self, name: str, size: int = 192) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 192
        return f"{self.name}:{total + self.LIMIT_192}"

class Widget193:
    """Widget number 193 with a docstring."""
    LIMIT_193 = 579

    def __init__(self, name: str, size: int = 193) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 193
        return f"{self.name}:{total + self.LIMIT_193}"

class Widget194:
    """Widget number 194 with a docstring."""
    LIMIT_194 = 582

    def __init__(self, name: str, size: int = 194) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 194
        return f"{self.name}:{total + self.LIMIT_194}"

class Widget195:
    """Widget number 195 with a docstring."""
    LIMIT_195 = 585

    def __init__(self, name: str, size: int = 195) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 195
        return f"{self.name}:{total + self.LIMIT_195}"

class Widget196:
    """Widget number 196 with a docstring."""
    LIMIT_196 = 588

    def __init__(self, name: str, size: int = 196) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 196
        return f"{self.name}:{total + self.LIMIT_196}"

class Widget197:
    """Widget number 197 with a docstring."""
    LIMIT_197 = 591

    def __init__(self, name: str, size: int = 197) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 197
        return f"{self.name}:{total + self.LIMIT_197}"

class Widget198:
    """Widget number 198 with a docstring."""
    LIMIT_198 = 594

    def __init__(self, name: str, size: int = 198) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 198
        return f"{self.name}:{total + self.LIMIT_198}"

class Widget199:
    """Widget number 199 with a docstring."""
    LIMIT_199 = 597

    def __init__(self, name: str, size: int = 199) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 199
        return f"{self.name}:{total + self.LIMIT_199}"

class Widget200:
    """Widget number 200 with a docstring."""
    LIMIT_200 = 600

    def __init__(self, name: str, size: int = 200) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 200
        return f"{self.name}:{total + self.LIMIT_200}"

class Widget201:
    """Widget number 201 with a docstring."""
    LIMIT_201 = 603

    def __init__(self, name: str, size: int = 201) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 201
        return f"{self.name}:{total + self.LIMIT_201}"

class Widget202:
    """Widget number 202 with a docstring."""
    LIMIT_202 = 606

    def __init__(self, name: str, size: int = 202) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 202
        return f"{self.name}:{total + self.LIMIT_202}"

class Widget203:
    """Widget number 203 with a docstring."""
    LIMIT_203 = 609

    def __init__(self, name: str, size: int = 203) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 203
        return f"{self.name}:{total + self.LIMIT_203}"

class Widget204:
    """Widget number 204 with a docstring."""
    LIMIT_204 = 612

    def __init__(self, name: str, size: int = 204) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 204
        return f"{self.name}:{total + self.LIMIT_204}"

class Widget205:
    """Widget number 205 with a docstring."""
    LIMIT_205 = 615

    def __init__(self, name: str, size: int = 205) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 205
        return f"{self.name}:{total + self.LIMIT_205}"

class Widget206:
    """Widget number 206 with a docstring."""
    LIMIT_206 = 618

    def __init__(self, name: str, size: int = 206) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 206
        return f"{self.name}:{total + self.LIMIT_206}"

class Widget207:
    """Widget number 207 with a docstring."""
    LIMIT_207 = 621

    def __init__(self, name: str, size: int = 207) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 207
        return f"{self.name}:{total + self.LIMIT_207}"

class Widget208:
    """Widget number 208 with a docstring."""
    LIMIT_208 = 624

    def __init__(self, name: str, size: int = 208) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 208
        return f"{self.name}:{total + self.LIMIT_208}"

class Widget209:
    """Widget number 209 with a docstring."""
    LIMIT_209 = 627

    def __init__(self, name: str, size: int = 209) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 209
        return f"{self.name}:{total + self.LIMIT_209}"

class Widget210:
    """Widget number 210 with a docstring."""
    LIMIT_210 = 630

    def __init__(self, name: str, size: int = 210) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 210
        return f"{self.name}:{total + self.LIMIT_210}"

class Widget211:
    """Widget number 211 with a docstring."""
    LIMIT_211 = 633

    def __init__(self, name: str, size: int = 211) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 211
        return f"{self.name}:{total + self.LIMIT_211}"

class Widget212:
    """Widget number 212 with a docstring."""
    LIMIT_212 = 636

    def __init__(self, name: str, size: int = 212) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 212
        return f"{self.name}:{total + self.LIMIT_212}"

class Widget213:
    """Widget number 213 with a docstring."""
    LIMIT_213 = 639

    def __init__(self, name: str, size: int = 213) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 213
        return f"{self.name}:{total + self.LIMIT_213}"

class Widget214:
    """Widget number 214 with a docstring."""
    LIMIT_214 = 642

    def __init__(self, name: str, size: int = 214) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 214
        return f"{self.name}:{total + self.LIMIT_214}"

class Widget215:
    """Widget number 215 with a docstring."""
    LIMIT_215 = 645

    def __init__(self, name: str, size: int = 215) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 215
        return f"{self.name}:{total + self.LIMIT_215}"

class Widget216:
    """Widget number 216 with a docstring."""
    LIMIT_216 = 648

    def __init__(self, name: str, size: int = 216) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 216
        return f"{self.name}:{total + self.LIMIT_216}"

class Widget217:
    """Widget number 217 with a docstring."""
    LIMIT_217 = 651

    def __init__(self, name: str, size: int = 217) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 217
        return f"{self.name}:{total + self.LIMIT_217}"

class Widget218:
    """Widget number 218 with a docstring."""
    LIMIT_218 = 654

    def __init__(self, name: str, size: int = 218) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 218
        return f"{self.name}:{total + self.LIMIT_218}"

class Widget219:
    """Widget number 219 with a docstring."""
    LIMIT_219 = 657

    def __init__(self, name: str, size: int = 219) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 219
        return f"{self.name}:{total + self.LIMIT_219}"

class Widget220:
    """Widget number 220 with a docstring."""
    LIMIT_220 = 660

    def __init__(self, name: str, size: int = 220) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 220
        return f"{self.name}:{total + self.LIMIT_220}"

class Widget221:
    """Widget number 221 with a docstring."""
    LIMIT_221 = 663

    def __init__(self, name: str, size: int = 221) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 221
        return f"{self.name}:{total + self.LIMIT_221}"

class Widget222:
    """Widget number 222 with a docstring."""
    LIMIT_222 = 666

    def __init__(self, name: str, size: int = 222) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 222
        return f"{self.name}:{total + self.LIMIT_222}"

class Widget223:
    """Widget number 223 with a docstring."""
    LIMIT_223 = 669

    def __init__(self, name: str, size: int = 223) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 223
        return f"{self.name}:{total + self.LIMIT_223}"

class Widget224:
    """Widget number 224 with a docstring."""
    LIMIT_224 = 672

    def __init__(self, name: str, size: int = 224) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 224
        return f"{self.name}:{total + self.LIMIT_224}"

class Widget225:
    """Widget number 225 with a docstring."""
    LIMIT_225 = 675

    def __init__(self, name: str, size: int = 225) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 225
        return f"{self.name}:{total + self.LIMIT_225}"

class Widget226:
    """Widget number 226 with a docstring."""
    LIMIT_226 = 678

    def __init__(self, name: str, size: int = 226) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 226
        return f"{self.name}:{total + self.LIMIT_226}"

class Widget227:
    """Widget number 227 with a docstring."""
    LIMIT_227 = 681

    def __init__(self, name: str, size: int = 227) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 227
        return f"{self.name}:{total + self.LIMIT_227}"

class Widget228:
    """Widget number 228 with a docstring."""
    LIMIT_228 = 684

    def __init__(self, name: str, size: int = 228) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 228
        return f"{self.name}:{total + self.LIMIT_228}"

class Widget229:
    """Widget number 229 with a docstring."""
    LIMIT_229 = 687

    def __init__(self, name: str, size: int = 229) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 229
        return f"{self.name}:{total + self.LIMIT_229}"

class Widget230:
    """Widget number 230 with a docstring."""
    LIMIT_230 = 690

    def __init__(self, name: str, size: int = 230) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 230
        return f"{self.name}:{total + self.LIMIT_230}"

class Widget231:
    """Widget number 231 with a docstring."""
    LIMIT_231 = 693

    def __init__(self, name: str, size: int = 231) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 231
        return f"{self.name}:{total + self.LIMIT_231}"

class Widget232:
    """Widget number 232 with a docstring."""
    LIMIT_232 = 696

    def __init__(self, name: str, size: int = 232) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 232
        return f"{self.name}:{total + self.LIMIT_232}"

class Widget233:
    """Widget number 233 with a docstring."""
    LIMIT_233 = 699

    def __init__(self, name: str, size: int = 233) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 233
        return f"{self.name}:{total + self.LIMIT_233}"

class Widget234:
    """Widget number 234 with a docstring."""
    LIMIT_234 = 702

    def __init__(self, name: str, size: int = 234) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 234
        return f"{self.name}:{total + self.LIMIT_234}"

class Widget235:
    """Widget number 235 with a docstring."""
    LIMIT_235 = 705

    def __init__(self, name: str, size: int = 235) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 235
        return f"{self.name}:{total + self.LIMIT_235}"

class Widget236:
    """Widget number 236 with a docstring."""
    LIMIT_236 = 708

    def __init__(self, name: str, size: int = 236) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 236
        return f"{self.name}:{total + self.LIMIT_236}"

class Widget237:
    """Widget number 237 with a docstring."""
    LIMIT_237 = 711

    def __init__(self, name: str, size: int = 237) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 237
        return f"{self.name}:{total + self.LIMIT_237}"

class Widget238:
    """Widget number 238 with a docstring."""
    LIMIT_238 = 714

    def __init__(self, name: str, size: int = 238) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 238
        return f"{self.name}:{total + self.LIMIT_238}"

class Widget239:
    """Widget number 239 with a docstring."""
    LIMIT_239 = 717

    def __init__(self, name: str, size: int = 239) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 239
        return f"{self.name}:{total + self.LIMIT_239}"

class Widget240:
    """Widget number 240 with a docstring."""
    LIMIT_240 = 720

    def __init__(self, name: str, size: int = 240) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 240
        return f"{self.name}:{total + self.LIMIT_240}"

class Widget241:
    """Widget number 241 with a docstring."""
    LIMIT_241 = 723

    def __init__(self, name: str, size: int = 241) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 241
        return f"{self.name}:{total + self.LIMIT_241}"

class Widget242:
    """Widget number 242 with a docstring."""
    LIMIT_242 = 726

    def __init__(self, name: str, size: int = 242) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 242
        return f"{self.name}:{total + self.LIMIT_242}"

class Widget243:
    """Widget number 243 with a docstring."""
    LIMIT_243 = 729

    def __init__(self, name: str, size: int = 243) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 243
        return f"{self.name}:{total + self.LIMIT_243}"

class Widget244:
    """Widget number 244 with a docstring."""
    LIMIT_244 = 732

    def __init__(self, name: str, size: int = 244) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 244
        return f"{self.name}:{total + self.LIMIT_244}"

class Widget245:
    """Widget number 245 with a docstring."""
    LIMIT_245 = 735

    def __init__(self, name: str, size: int = 245) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 245
        return f"{self.name}:{total + self.LIMIT_245}"

class Widget246:
    """Widget number 246 with a docstring."""
    LIMIT_246 = 738

    def __init__(self, name: str, size: int = 246) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 246
        return f"{self.name}:{total + self.LIMIT_246}"

class Widget247:
    """Widget number 247 with a docstring."""
    LIMIT_247 = 741

    def __init__(self, name: str, size: int = 247) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 247
        return f"{self.name}:{total + self.LIMIT_247}"

class Widget248:
    """Widget number 248 with a docstring."""
    LIMIT_248 = 744

    def __init__(self, name: str, size: int = 248) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 248
        return f"{self.name}:{total + self.LIMIT_248}"

class Widget249:
    """Widget number 249 with a docstring."""
    LIMIT_249 = 747

    def __init__(self, name: str, size: int = 249) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 249
        return f"{self.name}:{total + self.LIMIT_249}"

class Widget250:
    """Widget number 250 with a docstring."""
    LIMIT_250 = 750

    def __init__(self, name: str, size: int = 250) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 250
        return f"{self.name}:{total + self.LIMIT_250}"

class Widget251:
    """Widget number 251 with a docstring."""
    LIMIT_251 = 753

    def __init__(self, name: str, size: int = 251) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 251
        return f"{self.name}:{total + self.LIMIT_251}"

class Widget252:
    """Widget number 252 with a docstring."""
    LIMIT_252 = 756

    def __init__(self, name: str, size: int = 252) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 252
        return f"{self.name}:{total + self.LIMIT_252}"

class Widget253:
    """Widget number 253 with a docstring."""
    LIMIT_253 = 759

    def __init__(self, name: str, size: int = 253) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 253
        return f"{self.name}:{total + self.LIMIT_253}"

class Widget254:
    """Widget number 254 with a docstring."""
    LIMIT_254 = 762

    def __init__(self, name: str, size: int = 254) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 254
        return f"{self.name}:{total + self.LIMIT_254}"

class Widget255:
    """Widget number 255 with a docstring."""
    LIMIT_255 = 765

    def __init__(self, name: str, size: int = 255) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 255
        return f"{self.name}:{total + self.LIMIT_255}"

class Widget256:
    """Widget number 256 with a docstring."""
    LIMIT_256 = 768

    def __init__(self, name: str, size: int = 256) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 256
        return f"{self.name}:{total + self.LIMIT_256}"

class Widget257:
    """Widget number 257 with a docstring."""
    LIMIT_257 = 771

    def __init__(self, name: str, size: int = 257) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 257
        return f"{self.name}:{total + self.LIMIT_257}"

class Widget258:
    """Widget number 258 with a docstring."""
    LIMIT_258 = 774

    def __init__(self, name: str, size: int = 258) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 258
        return f"{self.name}:{total + self.LIMIT_258}"

class Widget259:
    """Widget number 259 with a docstring."""
    LIMIT_259 = 777

    def __init__(self, name: str, size: int = 259) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 259
        return f"{self.name}:{total + self.LIMIT_259}"

class Widget260:
    """Widget number 260 with a docstring."""
    LIMIT_260 = 780

    def __init__(self, name: str, size: int = 260) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 260
        return f"{self.name}:{total + self.LIMIT_260}"

class Widget261:
    """Widget number 261 with a docstring."""
    LIMIT_261 = 783

    def __init__(self, name: str, size: int = 261) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 261
        return f"{self.name}:{total + self.LIMIT_261}"

class Widget262:
    """Widget number 262 with a docstring."""
    LIMIT_262 = 786

    def __init__(self, name: str, size: int = 262) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 262
        return f"{self.name}:{total + self.LIMIT_262}"

class Widget263:
    """Widget number 263 with a docstring."""
    LIMIT_263 = 789

    def __init__(self, name: str, size: int = 263) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 263
        return f"{self.name}:{total + self.LIMIT_263}"

class Widget264:
    """Widget number 264 with a docstring."""
    LIMIT_264 = 792

    def __init__(self, name: str, size: int = 264) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 264
        return f"{self.name}:{total + self.LIMIT_264}"

class Widget265:
    """Widget number 265 with a docstring."""
    LIMIT_265 = 795

    def __init__(self, name: str, size: int = 265) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 265
        return f"{self.name}:{total + self.LIMIT_265}"

class Widget266:
    """Widget number 266 with a docstring."""
    LIMIT_266 = 798

    def __init__(self, name: str, size: int = 266) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 266
        return f"{self.name}:{total + self.LIMIT_266}"

class Widget267:
    """Widget number 267 with a docstring."""
    LIMIT_267 = 801

    def __init__(self, name: str, size: int = 267) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 267
        return f"{self.name}:{total + self.LIMIT_267}"

class Widget268:
    """Widget number 268 with a docstring."""
    LIMIT_268 = 804

    def __init__(self, name: str, size: int = 268) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 268
        return f"{self.name}:{total + self.LIMIT_268}"

class Widget269:
    """Widget number 269 with a docstring."""
    LIMIT_269 = 807

    def __init__(self, name: str, size: int = 269) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 269
        return f"{self.name}:{total + self.LIMIT_269}"

class Widget270:
    """Widget number 270 with a docstring."""
    LIMIT_270 = 810

    def __init__(self, name: str, size: int = 270) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 270
        return f"{self.name}:{total + self.LIMIT_270}"

class Widget271:
    """Widget number 271 with a docstring."""
    LIMIT_271 = 813

    def __init__(self, name: str, size: int = 271) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 271
        return f"{self.name}:{total + self.LIMIT_271}"

class Widget272:
    """Widget number 272 with a docstring."""
    LIMIT_272 = 816

    def __init__(self, name: str, size: int = 272) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 272
        return f"{self.name}:{total + self.LIMIT_272}"

class Widget273:
    """Widget number 273 with a docstring."""
    LIMIT_273 = 819

    def __init__(self, name: str, size: int = 273) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 273
        return f"{self.name}:{total + self.LIMIT_273}"

class Widget274:
    """Widget number 274 with a docstring."""
    LIMIT_274 = 822

    def __init__(self, name: str, size: int = 274) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 274
        return f"{self.name}:{total + self.LIMIT_274}"

class Widget275:
    """Widget number 275 with a docstring."""
    LIMIT_275 = 825

    def __init__(self, name: str, size: int = 275) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 275
        return f"{self.name}:{total + self.LIMIT_275}"

class Widget276:
    """Widget number 276 with a docstring."""
    LIMIT_276 = 828

    def __init__(self, name: str, size: int = 276) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 276
        return f"{self.name}:{total + self.LIMIT_276}"

class Widget277:
    """Widget number 277 with a docstring."""
    LIMIT_277 = 831

    def __init__(self, name: str, size: int = 277) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 277
        return f"{self.name}:{total + self.LIMIT_277}"

class Widget278:
    """Widget number 278 with a docstring."""
    LIMIT_278 = 834

    def __init__(self, name: str, size: int = 278) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 278
        return f"{self.name}:{total + self.LIMIT_278}"

class Widget279:
    """Widget number 279 with a docstring."""
    LIMIT_279 = 837

    def __init__(self, name: str, size: int = 279) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 279
        return f"{self.name}:{total + self.LIMIT_279}"

class Widget280:
    """Widget number 280 with a docstring."""
    LIMIT_280 = 840

    def __init__(self, name: str, size: int = 280) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 280
        return f"{self.name}:{total + self.LIMIT_280}"

class Widget281:
    """Widget number 281 with a docstring."""
    LIMIT_281 = 843

    def __init__(self, name: str, size: int = 281) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 281
        return f"{self.name}:{total + self.LIMIT_281}"

class Widget282:
    """Widget number 282 with a docstring."""
    LIMIT_282 = 846

    def __init__(self, name: str, size: int = 282) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 282
        return f"{self.name}:{total + self.LIMIT_282}"

class Widget283:
    """Widget number 283 with a docstring."""
    LIMIT_283 = 849

    def __init__(self, name: str, size: int = 283) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 283
        return f"{self.name}:{total + self.LIMIT_283}"

class Widget284:
    """Widget number 284 with a docstring."""
    LIMIT_284 = 852

    def __init__(self, name: str, size: int = 284) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 284
        return f"{self.name}:{total + self.LIMIT_284}"

class Widget285:
    """Widget number 285 with a docstring."""
    LIMIT_285 = 855

    def __init__(self, name: str, size: int = 285) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 285
        return f"{self.name}:{total + self.LIMIT_285}"

class Widget286:
    """Widget number 286 with a docstring."""
    LIMIT_286 = 858

    def __init__(self, name: str, size: int = 286) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 286
        return f"{self.name}:{total + self.LIMIT_286}"

class Widget287:
    """Widget number 287 with a docstring."""
    LIMIT_287 = 861

    def __init__(self, name: str, size: int = 287) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 287
        return f"{self.name}:{total + self.LIMIT_287}"

class Widget288:
    """Widget number 288 with a docstring."""
    LIMIT_288 = 864

    def __init__(self, name: str, size: int = 288) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 288
        return f"{self.name}:{total + self.LIMIT_288}"

class Widget289:
    """Widget number 289 with a docstring."""
    LIMIT_289 = 867

    def __init__(self, name: str, size: int = 289) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 289
        return f"{self.name}:{total + self.LIMIT_289}"

class Widget290:
    """Widget number 290 with a docstring."""
    LIMIT_290 = 870

    def __init__(self, name: str, size: int = 290) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 290
        return f"{self.name}:{total + self.LIMIT_290}"

class Widget291:
    """Widget number 291 with a docstring."""
    LIMIT_291 = 873

    def __init__(self, name: str, size: int = 291) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 291
        return f"{self.name}:{total + self.LIMIT_291}"

class Widget292:
    """Widget number 292 with a docstring."""
    LIMIT_292 = 876

    def __init__(self, name: str, size: int = 292) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 292
        return f"{self.name}:{total + self.LIMIT_292}"

class Widget293:
    """Widget number 293 with a docstring."""
    LIMIT_293 = 879

    def __init__(self, name: str, size: int = 293) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 293
        return f"{self.name}:{total + self.LIMIT_293}"

class Widget294:
    """Widget number 294 with a docstring."""
    LIMIT_294 = 882

    def __init__(self, name: str, size: int = 294) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 294
        return f"{self.name}:{total + self.LIMIT_294}"

class Widget295:
    """Widget number 295 with a docstring."""
    LIMIT_295 = 885

    def __init__(self, name: str, size: int = 295) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 295
        return f"{self.name}:{total + self.LIMIT_295}"

class Widget296:
    """Widget number 296 with a docstring."""
    LIMIT_296 = 888

    def __init__(self, name: str, size: int = 296) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 296
        return f"{self.name}:{total + self.LIMIT_296}"

class Widget297:
    """Widget number 297 with a docstring."""
    LIMIT_297 = 891

    def __init__(self, name: str, size: int = 297) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 297
        return f"{self.name}:{total + self.LIMIT_297}"

class Widget298:
    """Widget number 298 with a docstring."""
    LIMIT_298 = 894

    def __init__(self, name: str, size: int = 298) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 298
        return f"{self.name}:{total + self.LIMIT_298}"

class Widget299:
    """Widget number 299 with a docstring."""
    LIMIT_299 = 897

    def __init__(self, name: str, size: int = 299) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 299
        return f"{self.name}:{total + self.LIMIT_299}"

class Widget300:
    """Widget number 300 with a docstring."""
    LIMIT_300 = 900

    def __init__(self, name: str, size: int = 300) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 300
        return f"{self.name}:{total + self.LIMIT_300}"

class Widget301:
    """Widget number 301 with a docstring."""
    LIMIT_301 = 903

    def __init__(self, name: str, size: int = 301) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 301
        return f"{self.name}:{total + self.LIMIT_301}"

class Widget302:
    """Widget number 302 with a docstring."""
    LIMIT_302 = 906

    def __init__(self, name: str, size: int = 302) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 302
        return f"{self.name}:{total + self.LIMIT_302}"

class Widget303:
    """Widget number 303 with a docstring."""
    LIMIT_303 = 909

    def __init__(self, name: str, size: int = 303) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 303
        return f"{self.name}:{total + self.LIMIT_303}"

class Widget304:
    """Widget number 304 with a docstring."""
    LIMIT_304 = 912

    def __init__(self, name: str, size: int = 304) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 304
        return f"{self.name}:{total + self.LIMIT_304}"

class Widget305:
    """Widget number 305 with a docstring."""
    LIMIT_305 = 915

    def __init__(self, name: str, size: int = 305) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 305
        return f"{self.name}:{total + self.LIMIT_305}"

class Widget306:
    """Widget number 306 with a docstring."""
    LIMIT_306 = 918

    def __init__(self, name: str, size: int = 306) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 306
        return f"{self.name}:{total + self.LIMIT_306}"

class Widget307:
    """Widget number 307 with a docstring."""
    LIMIT_307 = 921

    def __init__(self, name: str, size: int = 307) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 307
        return f"{self.name}:{total + self.LIMIT_307}"

class Widget308:
    """Widget number 308 with a docstring."""
    LIMIT_308 = 924

    def __init__(self, name: str, size: int = 308) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 308
        return f"{self.name}:{total + self.LIMIT_308}"

class Widget309:
    """Widget number 309 with a docstring."""
    LIMIT_309 = 927

    def __init__(self, name: str, size: int = 309) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 309
        return f"{self.name}:{total + self.LIMIT_309}"

class Widget310:
    """Widget number 310 with a docstring."""
    LIMIT_310 = 930

    def __init__(self, name: str, size: int = 310) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 310
        return f"{self.name}:{total + self.LIMIT_310}"

class Widget311:
    """Widget number 311 with a docstring."""
    LIMIT_311 = 933

    def __init__(self, name: str, size: int = 311) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 311
        return f"{self.name}:{total + self.LIMIT_311}"

class Widget312:
    """Widget number 312 with a docstring."""
    LIMIT_312 = 936

    def __init__(self, name: str, size: int = 312) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 312
        return f"{self.name}:{total + self.LIMIT_312}"

class Widget313:
    """Widget number 313 with a docstring."""
    LIMIT_313 = 939

    def __init__(self, name: str, size: int = 313) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 313
        return f"{self.name}:{total + self.LIMIT_313}"

class Widget314:
    """Widget number 314 with a docstring."""
    LIMIT_314 = 942

    def __init__(self, name: str, size: int = 314) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 314
        return f"{self.name}:{total + self.LIMIT_314}"

class Widget315:
    """Widget number 315 with a docstring."""
    LIMIT_315 = 945

    def __init__(self, name: str, size: int = 315) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 315
        return f"{self.name}:{total + self.LIMIT_315}"

class Widget316:
    """Widget number 316 with a docstring."""
    LIMIT_316 = 948

    def __init__(self, name: str, size: int = 316) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 316
        return f"{self.name}:{total + self.LIMIT_316}"

class Widget317:
    """Widget number 317 with a docstring."""
    LIMIT_317 = 951

    def __init__(self, name: str, size: int = 317) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 317
        return f"{self.name}:{total + self.LIMIT_317}"

class Widget318:
    """Widget number 318 with a docstring."""
    LIMIT_318 = 954

    def __init__(self, name: str, size: int = 318) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 318
        return f"{self.name}:{total + self.LIMIT_318}"

class Widget319:
    """Widget number 319 with a docstring."""
    LIMIT_319 = 957

    def __init__(self, name: str, size: int = 319) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 319
        return f"{self.name}:{total + self.LIMIT_319}"

class Widget320:
    """Widget number 320 with a docstring."""
    LIMIT_320 = 960

    def __init__(self, name: str, size: int = 320) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 320
        return f"{self.name}:{total + self.LIMIT_320}"

class Widget321:
    """Widget number 321 with a docstring."""
    LIMIT_321 = 963

    def __init__(self, name: str, size: int = 321) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 321
        return f"{self.name}:{total + self.LIMIT_321}"

class Widget322:
    """Widget number 322 with a docstring."""
    LIMIT_322 = 966

    def __init__(self, name: str, size: int = 322) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 322
        return f"{self.name}:{total + self.LIMIT_322}"

class Widget323:
    """Widget number 323 with a docstring."""
    LIMIT_323 = 969

    def __init__(self, name: str, size: int = 323) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 323
        return f"{self.name}:{total + self.LIMIT_323}"

class Widget324:
    """Widget number 324 with a docstring."""
    LIMIT_324 = 972

    def __init__(self, name: str, size: int = 324) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 324
        return f"{self.name}:{total + self.LIMIT_324}"

class Widget325:
    """Widget number 325 with a docstring."""
    LIMIT_325 = 975

    def __init__(self, name: str, size: int = 325) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 325
        return f"{self.name}:{total + self.LIMIT_325}"

class Widget326:
    """Widget number 326 with a docstring."""
    LIMIT_326 = 978

    def __init__(self, name: str, size: int = 326) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 326
        return f"{self.name}:{total + self.LIMIT_326}"

class Widget327:
    """Widget number 327 with a docstring."""
    LIMIT_327 = 981

    def __init__(self, name: str, size: int = 327) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 327
        return f"{self.name}:{total + self.LIMIT_327}"

class Widget328:
    """Widget number 328 with a docstring."""
    LIMIT_328 = 984

    def __init__(self, name: str, size: int = 328) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 328
        return f"{self.name}:{total + self.LIMIT_328}"

class Widget329:
    """Widget number 329 with a docstring."""
    LIMIT_329 = 987

    def __init__(self, name: str, size: int = 329) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 329
        return f"{self.name}:{total + self.LIMIT_329}"

class Widget330:
    """Widget number 330 with a docstring."""
    LIMIT_330 = 990

    def __init__(self, name: str, size: int = 330) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 330
        return f"{self.name}:{total + self.LIMIT_330}"

class Widget331:
    """Widget number 331 with a docstring."""
    LIMIT_331 = 993

    def __init__(self, name: str, size: int = 331) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 331
        return f"{self.name}:{total + self.LIMIT_331}"

class Widget332:
    """Widget number 332 with a docstring."""
    LIMIT_332 = 996

    def __init__(self, name: str, size: int = 332) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 332
        return f"{self.name}:{total + self.LIMIT_332}"

class Widget333:
    """Widget number 333 with a docstring."""
    LIMIT_333 = 999

    def __init__(self, name: str, size: int = 333) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 333
        return f"{self.name}:{total + self.LIMIT_333}"

class Widget334:
    """Widget number 334 with a docstring."""
    LIMIT_334 = 1002

    def __init__(self, name: str, size: int = 334) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 334
        return f"{self.name}:{total + self.LIMIT_334}"

class Widget335:
    """Widget number 335 with a docstring."""
    LIMIT_335 = 1005

    def __init__(self, name: str, size: int = 335) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 335
        return f"{self.name}:{total + self.LIMIT_335}"

class Widget336:
    """Widget number 336 with a docstring."""
    LIMIT_336 = 1008

    def __init__(self, name: str, size: int = 336) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 336
        return f"{self.name}:{total + self.LIMIT_336}"

class Widget337:
    """Widget number 337 with a docstring."""
    LIMIT_337 = 1011

    def __init__(self, name: str, size: int = 337) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 337
        return f"{self.name}:{total + self.LIMIT_337}"

class Widget338:
    """Widget number 338 with a docstring."""
    LIMIT_338 = 1014

    def __init__(self, name: str, size: int = 338) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 338
        return f"{self.name}:{total + self.LIMIT_338}"

class Widget339:
    """Widget number 339 with a docstring."""
    LIMIT_339 = 1017

    def __init__(self, name: str, size: int = 339) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 339
        return f"{self.name}:{total + self.LIMIT_339}"

class Widget340:
    """Widget number 340 with a docstring."""
    LIMIT_340 = 1020

    def __init__(self, name: str, size: int = 340) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 340
        return f"{self.name}:{total + self.LIMIT_340}"

class Widget341:
    """Widget number 341 with a docstring."""
    LIMIT_341 = 1023

    def __init__(self, name: str, size: int = 341) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 341
        return f"{self.name}:{total + self.LIMIT_341}"

class Widget342:
    """Widget number 342 with a docstring."""
    LIMIT_342 = 1026

    def __init__(self, name: str, size: int = 342) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 342
        return f"{self.name}:{total + self.LIMIT_342}"

class Widget343:
    """Widget number 343 with a docstring."""
    LIMIT_343 = 1029

    def __init__(self, name: str, size: int = 343) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 343
        return f"{self.name}:{total + self.LIMIT_343}"

class Widget344:
    """Widget number 344 with a docstring."""
    LIMIT_344 = 1032

    def __init__(self, name: str, size: int = 344) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 344
        return f"{self.name}:{total + self.LIMIT_344}"

class Widget345:
    """Widget number 345 with a docstring."""
    LIMIT_345 = 1035

    def __init__(self, name: str, size: int = 345) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 345
        return f"{self.name}:{total + self.LIMIT_345}"

class Widget346:
    """Widget number 346 with a docstring."""
    LIMIT_346 = 1038

    def __init__(self, name: str, size: int = 346) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 346
        return f"{self.name}:{total + self.LIMIT_346}"

class Widget347:
    """Widget number 347 with a docstring."""
    LIMIT_347 = 1041

    def __init__(self, name: str, size: int = 347) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 347
        return f"{self.name}:{total + self.LIMIT_347}"

class Widget348:
    """Widget number 348 with a docstring."""
    LIMIT_348 = 1044

    def __init__(self, name: str, size: int = 348) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 348
        return f"{self.name}:{total + self.LIMIT_348}"

class Widget349:
    """Widget number 349 with a docstring."""
    LIMIT_349 = 1047

    def __init__(self, name: str, size: int = 349) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 349
        return f"{self.name}:{total + self.LIMIT_349}"

class Widget350:
    """Widget number 350 with a docstring."""
    LIMIT_350 = 1050

    def __init__(self, name: str, size: int = 350) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 350
        return f"{self.name}:{total + self.LIMIT_350}"

class Widget351:
    """Widget number 351 with a docstring."""
    LIMIT_351 = 1053

    def __init__(self, name: str, size: int = 351) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 351
        return f"{self.name}:{total + self.LIMIT_351}"

class Widget352:
    """Widget number 352 with a docstring."""
    LIMIT_352 = 1056

    def __init__(self, name: str, size: int = 352) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 352
        return f"{self.name}:{total + self.LIMIT_352}"

class Widget353:
    """Widget number 353 with a docstring."""
    LIMIT_353 = 1059

    def __init__(self, name: str, size: int = 353) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 353
        return f"{self.name}:{total + self.LIMIT_353}"

class Widget354:
    """Widget number 354 with a docstring."""
    LIMIT_354 = 1062

    def __init__(self, name: str, size: int = 354) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 354
        return f"{self.name}:{total + self.LIMIT_354}"

class Widget355:
    """Widget number 355 with a docstring."""
    LIMIT_355 = 1065

    def __init__(self, name: str, size: int = 355) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 355
        return f"{self.name}:{total + self.LIMIT_355}"

class Widget356:
    """Widget number 356 with a docstring."""
    LIMIT_356 = 1068

    def __init__(self, name: str, size: int = 356) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 356
        return f"{self.name}:{total + self.LIMIT_356}"

class Widget357:
    """Widget number 357 with a docstring."""
    LIMIT_357 = 1071

    def __init__(self, name: str, size: int = 357) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 357
        return f"{self.name}:{total + self.LIMIT_357}"

class Widget358:
    """Widget number 358 with a docstring."""
    LIMIT_358 = 1074

    def __init__(self, name: str, size: int = 358) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 358
        return f"{self.name}:{total + self.LIMIT_358}"

class Widget359:
    """Widget number 359 with a docstring."""
    LIMIT_359 = 1077

    def __init__(self, name: str, size: int = 359) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 359
        return f"{self.name}:{total + self.LIMIT_359}"

class Widget360:
    """Widget number 360 with a docstring."""
    LIMIT_360 = 1080

    def __init__(self, name: str, size: int = 360) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 360
        return f"{self.name}:{total + self.LIMIT_360}"

class Widget361:
    """Widget number 361 with a docstring."""
    LIMIT_361 = 1083

    def __init__(self, name: str, size: int = 361) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 361
        return f"{self.name}:{total + self.LIMIT_361}"

class Widget362:
    """Widget number 362 with a docstring."""
    LIMIT_362 = 1086

    def __init__(self, name: str, size: int = 362) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 362
        return f"{self.name}:{total + self.LIMIT_362}"

class Widget363:
    """Widget number 363 with a docstring."""
    LIMIT_363 = 1089

    def __init__(self, name: str, size: int = 363) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 363
        return f"{self.name}:{total + self.LIMIT_363}"

class Widget364:
    """Widget number 364 with a docstring."""
    LIMIT_364 = 1092

    def __init__(self, name: str, size: int = 364) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 364
        return f"{self.name}:{total + self.LIMIT_364}"

class Widget365:
    """Widget number 365 with a docstring."""
    LIMIT_365 = 1095

    def __init__(self, name: str, size: int = 365) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 365
        return f"{self.name}:{total + self.LIMIT_365}"

class Widget366:
    """Widget number 366 with a docstring."""
    LIMIT_366 = 1098

    def __init__(self, name: str, size: int = 366) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 366
        return f"{self.name}:{total + self.LIMIT_366}"

class Widget367:
    """Widget number 367 with a docstring."""
    LIMIT_367 = 1101

    def __init__(self, name: str, size: int = 367) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 367
        return f"{self.name}:{total + self.LIMIT_367}"

class Widget368:
    """Widget number 368 with a docstring."""
    LIMIT_368 = 1104

    def __init__(self, name: str, size: int = 368) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 368
        return f"{self.name}:{total + self.LIMIT_368}"

class Widget369:
    """Widget number 369 with a docstring."""
    LIMIT_369 = 1107

    def __init__(self, name: str, size: int = 369) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 369
        return f"{self.name}:{total + self.LIMIT_369}"

class Widget370:
    """Widget number 370 with a docstring."""
    LIMIT_370 = 1110

    def __init__(self, name: str, size: int = 370) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 370
        return f"{self.name}:{total + self.LIMIT_370}"

class Widget371:
    """Widget number 371 with a docstring."""
    LIMIT_371 = 1113

    def __init__(self, name: str, size: int = 371) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 371
        return f"{self.name}:{total + self.LIMIT_371}"

class Widget372:
    """Widget number 372 with a docstring."""
    LIMIT_372 = 1116

    def __init__(self, name: str, size: int = 372) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 372
        return f"{self.name}:{total + self.LIMIT_372}"

class Widget373:
    """Widget number 373 with a docstring."""
    LIMIT_373 = 1119

    def __init__(self, name: str, size: int = 373) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 373
        return f"{self.name}:{total + self.LIMIT_373}"

class Widget374:
    """Widget number 374 with a docstring."""
    LIMIT_374 = 1122

    def __init__(self, name: str, size: int = 374) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 374
        return f"{self.name}:{total + self.LIMIT_374}"

class Widget375:
    """Widget number 375 with a docstring."""
    LIMIT_375 = 1125

    def __init__(self, name: str, size: int = 375) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 375
        return f"{self.name}:{total + self.LIMIT_375}"

class Widget376:
    """Widget number 376 with a docstring."""
    LIMIT_376 = 1128

    def __init__(self, name: str, size: int = 376) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 376
        return f"{self.name}:{total + self.LIMIT_376}"

class Widget377:
    """Widget number 377 with a docstring."""
    LIMIT_377 = 1131

    def __init__(self, name: str, size: int = 377) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 377
        return f"{self.name}:{total + self.LIMIT_377}"

class Widget378:
    """Widget number 378 with a docstring."""
    LIMIT_378 = 1134

    def __init__(self, name: str, size: int = 378) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 378
        return f"{self.name}:{total + self.LIMIT_378}"

class Widget379:
    """Widget number 379 with a docstring."""
    LIMIT_379 = 1137

    def __init__(self, name: str, size: int = 379) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 379
        return f"{self.name}:{total + self.LIMIT_379}"

class Widget380:
    """Widget number 380 with a docstring."""
    LIMIT_380 = 1140

    def __init__(self, name: str, size: int = 380) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 380
        return f"{self.name}:{total + self.LIMIT_380}"

class Widget381:
    """Widget number 381 with a docstring."""
    LIMIT_381 = 1143

    def __init__(self, name: str, size: int = 381) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 381
        return f"{self.name}:{total + self.LIMIT_381}"

class Widget382:
    """Widget number 382 with a docstring."""
    LIMIT_382 = 1146

    def __init__(self, name: str, size: int = 382) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 382
        return f"{self.name}:{total + self.LIMIT_382}"

class Widget383:
    """Widget number 383 with a docstring."""
    LIMIT_383 = 1149

    def __init__(self, name: str, size: int = 383) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 383
        return f"{self.name}:{total + self.LIMIT_383}"

class Widget384:
    """Widget number 384 with a docstring."""
    LIMIT_384 = 1152

    def __init__(self, name: str, size: int = 384) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 384
        return f"{self.name}:{total + self.LIMIT_384}"

class Widget385:
    """Widget number 385 with a docstring."""
    LIMIT_385 = 1155

    def __init__(self, name: str, size: int = 385) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 385
        return f"{self.name}:{total + self.LIMIT_385}"

class Widget386:
    """Widget number 386 with a docstring."""
    LIMIT_386 = 1158

    def __init__(self, name: str, size: int = 386) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 386
        return f"{self.name}:{total + self.LIMIT_386}"

class Widget387:
    """Widget number 387 with a docstring."""
    LIMIT_387 = 1161

    def __init__(self, name: str, size: int = 387) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 387
        return f"{self.name}:{total + self.LIMIT_387}"

class Widget388:
    """Widget number 388 with a docstring."""
    LIMIT_388 = 1164

    def __init__(self, name: str, size: int = 388) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 388
        return f"{self.name}:{total + self.LIMIT_388}"

class Widget389:
    """Widget number 389 with a docstring."""
    LIMIT_389 = 1167

    def __init__(self, name: str, size: int = 389) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 389
        return f"{self.name}:{total + self.LIMIT_389}"

class Widget390:
    """Widget number 390 with a docstring."""
    LIMIT_390 = 1170

    def __init__(self, name: str, size: int = 390) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 390
        return f"{self.name}:{total + self.LIMIT_390}"

class Widget391:
    """Widget number 391 with a docstring."""
    LIMIT_391 = 1173

    def __init__(self, name: str, size: int = 391) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 391
        return f"{self.name}:{total + self.LIMIT_391}"

class Widget392:
    """Widget number 392 with a docstring."""
    LIMIT_392 = 1176

    def __init__(self, name: str, size: int = 392) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 392
        return f"{self.name}:{total + self.LIMIT_392}"

class Widget393:
    """Widget number 393 with a docstring."""
    LIMIT_393 = 1179

    def __init__(self, name: str, size: int = 393) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 393
        return f"{self.name}:{total + self.LIMIT_393}"

class Widget394:
    """Widget number 394 with a docstring."""
    LIMIT_394 = 1182

    def __init__(self, name: str, size: int = 394) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 394
        return f"{self.name}:{total + self.LIMIT_394}"

class Widget395:
    """Widget number 395 with a docstring."""
    LIMIT_395 = 1185

    def __init__(self, name: str, size: int = 395) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 395
        return f"{self.name}:{total + self.LIMIT_395}"

class Widget396:
    """Widget number 396 with a docstring."""
    LIMIT_396 = 1188

    def __init__(self, name: str, size: int = 396) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 396
        return f"{self.name}:{total + self.LIMIT_396}"

class Widget397:
    """Widget number 397 with a docstring."""
    LIMIT_397 = 1191

    def __init__(self, name: str, size: int = 397) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 397
        return f"{self.name}:{total + self.LIMIT_397}"

class Widget398:
    """Widget number 398 with a docstring."""
    LIMIT_398 = 1194

    def __init__(self, name: str, size: int = 398) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 398
        return f"{self.name}:{total + self.LIMIT_398}"

class Widget399:
    """Widget number 399 with a docstring."""
    LIMIT_399 = 1197

    def __init__(self, name: str, size: int = 399) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 399
        return f"{self.name}:{total + self.LIMIT_399}"

class Widget400:
    """Widget number 400 with a docstring."""
    LIMIT_400 = 1200

    def __init__(self, name: str, size: int = 400) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 400
        return f"{self.name}:{total + self.LIMIT_400}"

class Widget401:
    """Widget number 401 with a docstring."""
    LIMIT_401 = 1203

    def __init__(self, name: str, size: int = 401) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 401
        return f"{self.name}:{total + self.LIMIT_401}"

class Widget402:
    """Widget number 402 with a docstring."""
    LIMIT_402 = 1206

    def __init__(self, name: str, size: int = 402) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 402
        return f"{self.name}:{total + self.LIMIT_402}"

class Widget403:
    """Widget number 403 with a docstring."""
    LIMIT_403 = 1209

    def __init__(self, name: str, size: int = 403) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 403
        return f"{self.name}:{total + self.LIMIT_403}"

class Widget404:
    """Widget number 404 with a docstring."""
    LIMIT_404 = 1212

    def __init__(self, name: str, size: int = 404) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 404
        return f"{self.name}:{total + self.LIMIT_404}"

class Widget405:
    """Widget number 405 with a docstring."""
    LIMIT_405 = 1215

    def __init__(self, name: str, size: int = 405) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 405
        return f"{self.name}:{total + self.LIMIT_405}"

class Widget406:
    """Widget number 406 with a docstring."""
    LIMIT_406 = 1218

    def __init__(self, name: str, size: int = 406) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 406
        return f"{self.name}:{total + self.LIMIT_406}"

class Widget407:
    """Widget number 407 with a docstring."""
    LIMIT_407 = 1221

    def __init__(self, name: str, size: int = 407) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 407
        return f"{self.name}:{total + self.LIMIT_407}"

class Widget408:
    """Widget number 408 with a docstring."""
    LIMIT_408 = 1224

    def __init__(self, name: str, size: int = 408) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 408
        return f"{self.name}:{total + self.LIMIT_408}"

class Widget409:
    """Widget number 409 with a docstring."""
    LIMIT_409 = 1227

    def __init__(self, name: str, size: int = 409) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 409
        return f"{self.name}:{total + self.LIMIT_409}"

class Widget410:
    """Widget number 410 with a docstring."""
    LIMIT_410 = 1230

    def __init__(self, name: str, size: int = 410) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 410
        return f"{self.name}:{total + self.LIMIT_410}"

class Widget411:
    """Widget number 411 with a docstring."""
    LIMIT_411 = 1233

    def __init__(self, name: str, size: int = 411) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 411
        return f"{self.name}:{total + self.LIMIT_411}"

class Widget412:
    """Widget number 412 with a docstring."""
    LIMIT_412 = 1236

    def __init__(self, name: str, size: int = 412) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 412
        return f"{self.name}:{total + self.LIMIT_412}"

class Widget413:
    """Widget number 413 with a docstring."""
    LIMIT_413 = 1239

    def __init__(self, name: str, size: int = 413) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 413
        return f"{self.name}:{total + self.LIMIT_413}"

class Widget414:
    """Widget number 414 with a docstring."""
    LIMIT_414 = 1242

    def __init__(self, name: str, size: int = 414) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 414
        return f"{self.name}:{total + self.LIMIT_414}"

class Widget415:
    """Widget number 415 with a docstring."""
    LIMIT_415 = 1245

    def __init__(self, name: str, size: int = 415) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 415
        return f"{self.name}:{total + self.LIMIT_415}"

class Widget416:
    """Widget number 416 with a docstring."""
    LIMIT_416 = 1248

    def __init__(self, name: str, size: int = 416) -> None:
        self.name = name
        self.size = size

    def render(self, items: List[Dict[str, Any]]) -> str:
        total = sum(int(x.get("value", 0)) for x in items)  # sum of item values 416
        return f"{self.name}:{total + self.LIMIT_416}"

