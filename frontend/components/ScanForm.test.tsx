import { render, screen, fireEvent } from "@testing-library/react";
import { ScanForm } from "./ScanForm";

test("submit button is disabled when textarea is empty", () => {
  render(<ScanForm onSubmit={jest.fn()} loading={false} />);
  expect(screen.getByRole("button", { name: /scan/i })).toBeDisabled();
});

test("calls onSubmit with content and selected type", () => {
  const onSubmit = jest.fn();
  render(<ScanForm onSubmit={onSubmit} loading={false} />);
  fireEvent.change(screen.getByPlaceholderText(/paste an email/i), { target: { value: "suspicious text" } });
  fireEvent.click(screen.getByRole("button", { name: /email/i }));
  fireEvent.click(screen.getByRole("button", { name: /scan/i }));
  expect(onSubmit).toHaveBeenCalledWith("suspicious text", "email");
});

test("submit button disabled while loading", () => {
  render(<ScanForm onSubmit={jest.fn()} loading={true} />);
  expect(screen.getByRole("button", { name: /scan/i })).toBeDisabled();
});
