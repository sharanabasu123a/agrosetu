import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import HeroActions from "@/components/home/HeroActions";

describe("shadcn/ui components", () => {
  it("renders Button variants cleanly", () => {
    render(<Button variant="outline">Check Availability</Button>);
    const button = screen.getByRole("button", { name: /check availability/i });
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute("data-slot", "button");
  });

  it("cycles Farmer, Labour, and Vehicle Owner role previews in HeroActions", () => {
    render(<HeroActions supabaseConfigured={false} />);

    expect(screen.getByText(/Configure \.env for Supabase/i)).toBeInTheDocument();
    const toggleBtn = screen.getByRole("button", { name: /role view: farmer/i });
    fireEvent.click(toggleBtn);

    expect(
      screen.getByRole("button", { name: /role view: labour/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/labour workflow preview/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /role view: labour/i }));
    expect(
      screen.getByRole("button", { name: /role view: vehicle owner/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/vehicle owner workflow preview/i)).toBeInTheDocument();
  });
});
