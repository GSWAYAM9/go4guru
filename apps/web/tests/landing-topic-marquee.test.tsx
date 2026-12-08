import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TopicMarquee } from "@/components/landing/topic-marquee";
import { TOPIC_ROWS, topicLessonHref } from "@/lib/landing-data";

describe("home page topic marquee", () => {
  it("renders two rows, each with its pills twice for a seamless loop", () => {
    render(<TopicMarquee />);
    const rows = screen.getAllByTestId("topic-marquee-row");
    expect(rows).toHaveLength(2);
    rows.forEach((row, i) => {
      expect(within(row).getAllByRole("listitem", { hidden: true })).toHaveLength(TOPIC_ROWS[i].length * 2);
    });
  });

  it("exposes each topic once to screen readers and keyboard, linking to the whiteboard", () => {
    render(<TopicMarquee />);
    const links = screen.getAllByRole("link");
    const total = TOPIC_ROWS.reduce((n, row) => n + row.length, 0);
    expect(links).toHaveLength(total);
    const photosynthesis = screen.getByRole("link", { name: /Photosynthesis/ });
    expect(photosynthesis).toHaveAttribute("href", "/whiteboard?topic=Photosynthesis");
  });

  it("encodes topic names safely and never auto-starts a lesson", () => {
    const href = topicLessonHref("Light: reflection and refraction");
    expect(href).toBe("/whiteboard?topic=Light%3A%20reflection%20and%20refraction");
    expect(href).not.toContain("autostart");
  });
});
