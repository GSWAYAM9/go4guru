import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AIAvatarTeacher } from "../src/components/whiteboard/ai-avatar-teacher";

describe("AIAvatarTeacher Component", () => {
  it("renders Nilaa AI photorealistic Simli AI Avatar Teacher profile by default", () => {
    render(
      <AIAvatarTeacher
        teacherName="Nilaa AI"
        state="idle"
        teachingLanguage="English"
      />
    );

    const img = screen.getByRole("img", { name: /Nilaa AI - Real AI Avatar Teacher/i });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/avatars/nilaa-ai-portrait.jpg");
    expect(screen.getByText("Nilaa AI")).toBeInTheDocument();
    expect(screen.queryByText(/Simli AI Avatar/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Simli WebRTC/i)).not.toBeInTheDocument();
    expect(screen.getByText(/LIVE · English/i)).toBeInTheDocument();
  });

  it("renders Riya Ma'am photorealistic portrait and female educator profile by default", () => {
    render(
      <AIAvatarTeacher
        teacherName="Riya Ma'am"
        state="idle"
        teachingLanguage="English"
      />
    );

    const img = screen.getByRole("img", { name: /Riya Ma'am - Real AI Avatar Teacher/i });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/avatars/riya-maam-portrait.jpg");
    expect(screen.getByText("Riya Ma'am")).toBeInTheDocument();
    expect(screen.getByText(/Senior Science & CBSE Educator/i)).toBeInTheDocument();
    expect(screen.getByText(/LIVE · English/i)).toBeInTheDocument();
  });

  it("renders Arun Sir photorealistic portrait and male educator profile when selected", () => {
    render(
      <AIAvatarTeacher
        teacherName="Arun Sir"
        state="idle"
        teachingLanguage="Hindi"
      />
    );

    const img = screen.getByRole("img", { name: /Arun Sir - Real AI Avatar Teacher/i });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/avatars/arun-sir-portrait.jpg");
    expect(screen.getByText("Arun Sir")).toBeInTheDocument();
    expect(screen.getByText(/JEE & NEET STEM Specialist/i)).toBeInTheDocument();
    expect(screen.getByText(/LIVE · Hindi/i)).toBeInTheDocument();
  });

  it("renders speaking state with speech spectrum visualizer", () => {
    render(
      <AIAvatarTeacher
        teacherName="Riya Ma'am"
        state="speaking"
        teachingLanguage="English"
      />
    );

    expect(screen.getByLabelText(/Teacher voice activity visualizer/i)).toBeInTheDocument();
    expect(screen.getByText(/Speaking\.\.\./i)).toBeInTheDocument();
  });

  it("renders listening and thinking states with appropriate labels", () => {
    const { rerender } = render(
      <AIAvatarTeacher
        teacherName="Riya Ma'am"
        state="listening"
        teachingLanguage="Tamil"
      />
    );
    expect(screen.getByText(/Listening to doubt\.\.\./i)).toBeInTheDocument();

    rerender(
      <AIAvatarTeacher
        teacherName="Riya Ma'am"
        state="thinking"
        teachingLanguage="Tamil"
      />
    );
    expect(screen.getByText(/Thinking\.\.\./i)).toBeInTheDocument();
  });

  it("renders student activeness score and countdown timer", () => {
    render(
      <AIAvatarTeacher
        teacherName="Riya Ma'am"
        state="idle"
        teachingLanguage="English"
        activenessScore={75}
        remainingTimeFormatted="18:45 left"
      />
    );

    expect(screen.getByText(/75 activeness/i)).toBeInTheDocument();
    expect(screen.getByText("18:45 left")).toBeInTheDocument();
  });
});
