import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { FoundationStatus } from "@/components/foundation-status";
import { MathText } from "@/components/math-text";
import { AuthProvider } from "@/lib/auth-context";

describe("Nilaa AI LandingPage & Core Components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Nilaa AI hero, logo, and interactive sections", () => {
    render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Master every subject one chapter at a time, with every step checked\./i,
      })
    ).toBeInTheDocument();
    expect(screen.getAllByAltText(/^Nilaa AI$/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Nilaa AI · India and the USA/i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /go4guru\.com/i }).length
    ).toBeGreaterThan(0);
  });

  it("marks the sample question, shows real coverage, switches currency pricing, and expands FAQ items", () => {
    render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    // Coverage figures come from the seeded curriculum (315 chapters).
    expect(screen.getByRole("heading", { name: /315 chapters\./i })).toBeInTheDocument();

    // Hint before answering, then a wrong and a right answer on the sample question.
    fireEvent.click(screen.getByRole("button", { name: /Show a hint first/i }));
    expect(screen.getByText(/a = 11 and d = 3/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /A 30/i }));
    expect(screen.getByText(/Not this one\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /D 31/i }));
    expect(screen.getByText(/n − 1 = 30 and n = 31/i)).toBeInTheDocument();

    // Switch currency from USD to INR and billing cycle to Yearly
    fireEvent.click(screen.getByRole("button", { name: /India · INR/i }));
    expect(screen.getByText("₹1,899")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Pay yearly/i }));
    expect(screen.getByText("₹1,599")).toBeInTheDocument();

    // Expand an FAQ item
    const toursBtn = screen.getByRole("button", {
      name: /International Educational Tours\?/i,
    });
    expect(toursBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toursBtn);
    expect(toursBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/upcoming tour itineraries/i)
    ).toBeInTheDocument();
  });

  it("FoundationStatus renders truthful error banner when backend API is unreachable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Failed to fetch")
    );

    render(<FoundationStatus />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /NETWORK_UNREACHABLE/i
      );
    });
  });

  it("renders KaTeX math safely without executing script tags in prose", () => {
    const { container } = render(
      <MathText text={'Solve $x^2 + 1 = 5$ <script>alert("xss")</script>'} />
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector(".katex")).not.toBeNull();
    expect(container.textContent).toContain('<script>alert("xss")</script>');
  });
});

describe("Nilaa AI brand", () => {
  it("renders the logo picture and the styled Nilaa AI name", async () => {
    const { BrandName, BrandLogo } = await import("@/components/brand/brand");
    const { render: r } = await import("@testing-library/react");
    const { container } = r(
      <>
        <BrandLogo />
        <BrandName />
      </>
    );
    expect(container.querySelector('img[src="/brand/nilaa-ai-logo.png"]')).not.toBeNull();
    expect(container.textContent).toContain("Nilaa");
    expect(container.textContent).toContain("AI");
  });
});
