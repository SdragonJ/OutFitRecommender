package com.outfit.service;

import org.w3c.dom.Element;
import org.w3c.dom.NamedNodeMap;
import org.w3c.dom.Node;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * AI 가 만든 SVG 를 앱에 보내기 전에 정리한다. 허용한 도형·속성만 남기고,
 * {@code <use href="#id">} 는 앱의 지원 여부에 기대지 않도록 실제 도형으로 펼친다.
 * 결과는 바깥 {@code <svg>} 태그가 없는 조각이다.
 */
public final class SvgSanitizer {

    private static final Set<String> SHAPES = Set.of("g", "path", "circle", "ellipse", "rect", "line");
    private static final Set<String> STYLE = Set.of(
            "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
            "opacity", "fill-opacity", "stroke-opacity", "fill-rule");
    private static final Set<String> GEOMETRY = Set.of(
            "d", "transform", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "width", "height");
    private static final int MAX_LENGTH = 100_000;
    private static final int MAX_DEPTH = 12;

    private SvgSanitizer() {
    }

    /** @throws IllegalArgumentException SVG 가 아니거나, 그릴 것이 없거나, 너무 큰 경우 */
    public static String sanitize(String text) {
        int from = text == null ? -1 : text.indexOf("<svg");
        int to = text == null ? -1 : text.lastIndexOf("</svg>");
        if (from < 0 || to < from) {
            throw new IllegalArgumentException("SVG 가 없습니다");
        }
        Element root = parse(text.substring(from, to + 6));
        Map<String, Element> ids = new HashMap<>();
        index(root, ids);

        StringBuilder out = new StringBuilder("<g");
        attributes(root, STYLE, out);
        out.append('>');
        int before = out.length();
        children(root, ids, out, 0);
        if (out.length() == before) {
            throw new IllegalArgumentException("그릴 도형이 없습니다");
        }
        return out.append("</g>").toString();
    }

    private static Element parse(String svg) {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            return f.newDocumentBuilder().parse(new InputSource(new StringReader(svg))).getDocumentElement();
        } catch (Exception e) {
            throw new IllegalArgumentException("SVG 를 읽지 못했습니다", e);
        }
    }

    private static void index(Element e, Map<String, Element> ids) {
        if (!e.getAttribute("id").isEmpty()) {
            ids.put(e.getAttribute("id"), e);
        }
        for (Node n = e.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element child) {
                index(child, ids);
            }
        }
    }

    private static void children(Element e, Map<String, Element> ids, StringBuilder out, int depth) {
        for (Node n = e.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element child) {
                element(child, ids, out, depth + 1);
            }
        }
    }

    private static void element(Element e, Map<String, Element> ids, StringBuilder out, int depth) {
        if (depth > MAX_DEPTH || out.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("SVG 가 너무 복잡합니다");
        }
        String tag = e.getTagName();
        if (tag.equals("use")) {
            String href = e.getAttribute("href").isEmpty() ? e.getAttribute("xlink:href") : e.getAttribute("href");
            Element target = href.startsWith("#") ? ids.get(href.substring(1)) : null;
            if (target != null) {
                out.append("<g");
                attributes(e, STYLE, out);
                String move = e.getAttribute("x").isEmpty() && e.getAttribute("y").isEmpty() ? ""
                        : " translate(" + number(e.getAttribute("x")) + "," + number(e.getAttribute("y")) + ")";
                String transform = (e.getAttribute("transform") + move).trim();
                if (!transform.isEmpty()) {
                    out.append(" transform=\"").append(escape(transform)).append('"');
                }
                out.append('>');
                element(target, ids, out, depth + 1);
                out.append("</g>");
            }
            return;
        }
        if (tag.equals("defs") || !SHAPES.contains(tag)) {
            return; // defs 안의 도형은 use 로 불릴 때만 그린다
        }
        out.append('<').append(tag);
        attributes(e, STYLE, out);
        attributes(e, GEOMETRY, out);
        if (tag.equals("g")) {
            out.append('>');
            children(e, ids, out, depth);
            out.append("</g>");
        } else {
            out.append("/>");
        }
    }

    private static void attributes(Element e, Set<String> allowed, StringBuilder out) {
        NamedNodeMap map = e.getAttributes();
        for (int i = 0; i < map.getLength(); i++) {
            String name = map.item(i).getNodeName();
            String value = map.item(i).getNodeValue();
            if (allowed.contains(name) && !value.toLowerCase().contains("url(")) {
                out.append(' ').append(name).append("=\"").append(escape(value)).append('"');
            }
        }
    }

    private static String number(String s) {
        return s.matches("-?\\d+(\\.\\d+)?") ? s : "0";
    }

    private static String escape(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace("\"", "&quot;");
    }
}
