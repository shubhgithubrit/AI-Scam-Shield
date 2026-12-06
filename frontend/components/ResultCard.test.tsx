import { render, screen } from "@testing-library/react";
import { ResultCard } from "./ResultCard";

test("renders risk label, flags, and actions", () => {
  render(<ResultCard result={{
    risk_level: "dangerous", confidence: 0.95, category: "phishing_email",
    red_flags: ["urgent language"], explanation: "Looks like phishing.",
    recommended_actions: ["Do not click links"],
  }} />);
  expect(screen.getByText("Dangerous")).toBeInTheDocument();
  expect(screen.getByText("urgent language")).toBeInTheDocument();
  expect(screen.getByText("Do not click links")).toBeInTheDocument();
  expect(screen.getByText("Looks like phishing.")).toBeInTheDocument();
});
