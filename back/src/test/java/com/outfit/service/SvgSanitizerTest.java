package com.outfit.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SvgSanitizerTest {

    @Test
    void useIsExpandedAndUnsafeContentRemoved() {
        String in = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>x()</script>"
                + "<path id=\"l\" d=\"M0 0\" onload=\"x()\" fill=\"url(#a)\"/>"
                + "<use href=\"#l\" transform=\"matrix(-1 0 0 1 600 0)\"/></svg>";
        assertEquals("<g><path d=\"M0 0\"/><g transform=\"matrix(-1 0 0 1 600 0)\"><path d=\"M0 0\"/></g></g>",
                SvgSanitizer.sanitize(in));
    }

    @Test
    void rejectsNonSvgAndSelfReference() {
        assertThrows(IllegalArgumentException.class, () -> SvgSanitizer.sanitize("그릴 수 없어요"));
        assertThrows(IllegalArgumentException.class,
                () -> SvgSanitizer.sanitize("<svg><g id=\"a\"><use href=\"#a\"/></g></svg>"));
    }
}
