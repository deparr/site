import {
    type Attributes,
    type HTMLRenderer,
    type Image,
    type Link,
    type Para,
    type Section,
    type Visitor,
    type CodeBlock,
    Symb,
    Table
} from "@djot/djot";

import { wrapAndHighlightCode } from "../ts_highlight/mod.ts";
import emojidata from "./emoji-en-US.json" with { type: "json" };

const emoji_map = new Map(Object.entries(emojidata));

function normalize(emoji_name: string): string {
    return emoji_name.replaceAll(" ", "_").toLowerCase();
}

function has_class(attrs: Attributes | undefined, _class: string): boolean {
    if (!attrs) return false;
    if (!attrs.class) return false;
    return attrs.class.split(" ").includes(_class);
}

export const filters = () => ({
    link: (el: Link) => {
        if (!el.destination) return;

        // internal and ends with /
        if (el.destination.match(/^[#/]/)) {
            if (el.destination.endsWith("/") && el.destination.length > 1) {
                el.destination = el.destination.substring(
                    0,
                    el.destination.length - 1,
                );
            }

            // any external link
        } else if (el.destination.match(/^https?/)) {
            el.attributes = el.attributes ?? {};
            el.attributes.target = "_blank";
        }
    },
    section: (el: Section) => {
        if (!el.autoAttributes?.id) return;
        el.autoAttributes.id = el.autoAttributes.id.toLowerCase();
    },
});

export const overrides: Visitor<HTMLRenderer, string> = {
    para: (para: Para, r: HTMLRenderer): string => {
        if (para.children.length == 1 && para.children[0].tag == "image") {
            return `<figure${r.renderAttributes(para)}>${r.renderChildren(para)}</figure>`;
        }
        return r.renderAstNodeDefault(para);
    },
    image: (image: Image, r: HTMLRenderer): string => {
        const destination = image.destination ?? "";
        if (has_class(image.attributes, "video")) {
            return `<video src="${destination}" controls muted=true></video>`;
        }
        if (!image.attributes) image.attributes = {}
        image.attributes.loading = "lazy";
        return r.renderAstNodeDefault(image);
    },
    code_block: (code_block: CodeBlock, _r: HTMLRenderer): string => {
        return wrapAndHighlightCode(code_block.text.trim(), code_block.lang);
    },
    symb: (symb: Symb, r: HTMLRenderer): string => {
        const normalized_alias = normalize(symb.alias);
        const emoji = emoji_map.get(normalized_alias);
        if (!emoji) return r.renderAstNodeDefault(symb);

        const readable_alias = normalized_alias.replaceAll("_", " ");
        return `<span role="img" aria-label="${readable_alias} emoji">${emoji}</span>`;
    },
    table: (table: Table, r: HTMLRenderer): string => {
        const caption = table.children.filter((c) => c.tag === "caption");
        const rows = table.children.filter((c) => c.tag === "row");

        let n = 0;
        while (n < rows.length && rows[n].head) n++;

        const thead = rows.slice(0, n);
        const tbody = rows.slice(n);

        const sections = [`<table${r.renderAttributes(table)}>`];
        sections.push(r.renderChildren({ ...table, children: caption }));
        if (thead.length > 0)
            sections.push(`<thead>\n${r.renderChildren({ ...table, children: thead })}</thead>`);
        sections.push(`<tbody>\n${r.renderChildren({ ...table, children: tbody })}</tbody>`);
        sections.push(`</table>`);

        return sections.join("\n");
    },
};
