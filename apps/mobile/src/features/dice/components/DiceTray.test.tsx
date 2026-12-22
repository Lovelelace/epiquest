import type { PhysicalResult } from "@epiquest/rules";
import { act, render } from "@testing-library/react-native";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import { AccessibilityInfo } from "react-native";
import { DiceTray } from "./DiceTray";

let mockCreate: ((gl: ExpoWebGLRenderingContext) => void) | null = null;
jest.mock("expo-gl", () => ({
  GLView: ({ onContextCreate }: { onContextCreate: typeof mockCreate }) => {
    mockCreate = onContextCreate;
    return null;
  },
}));
const mockScene = {
  setDice: jest.fn(),
  pickUp: jest.fn(),
  throwDice: jest.fn(),
  showResults: jest.fn(),
  dispose: jest.fn(),
};
const mockTrayScene = jest.fn(() => mockScene);
jest.mock("../tray/scene", () => ({
  TrayScene: function TrayScene() {
    return mockTrayScene();
  },
}));

const results: PhysicalResult[] = [{ kind: 20, label: "17", kept: true }];

function tray(props: Partial<React.ComponentProps<typeof DiceTray>> = {}) {
  return (
    <DiceTray kinds={[20]} isRolling={false} results={null} onSettled={jest.fn()} {...props} />
  );
}

async function show(props: Partial<React.ComponentProps<typeof DiceTray>> = {}) {
  const view = await render(tray(props));
  await act(async () => mockCreate?.({} as ExpoWebGLRenderingContext));
  return view;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
});

describe("3D dice tray", () => {
  it("settles once the dice have stopped", async () => {
    const onSettled = jest.fn();
    let stop = () => {};
    mockScene.throwDice.mockReturnValue(new Promise<void>((resolve) => (stop = resolve)));
    const { rerender } = await show({ onSettled });
    await rerender(tray({ isRolling: true, onSettled }));
    expect(mockScene.pickUp).toHaveBeenCalledTimes(1);
    await rerender(tray({ results, onSettled }));
    expect(mockScene.throwDice).toHaveBeenCalledWith(results);
    expect(onSettled).not.toHaveBeenCalled();
    await act(async () => stop());
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it("puts the dice back after a roll that failed", async () => {
    const { rerender } = await show();
    await rerender(tray({ isRolling: true }));
    mockScene.setDice.mockClear();
    await rerender(tray());
    expect(mockScene.setDice).toHaveBeenCalledWith([20]);
  });

  it("shows the result at once when the phone asks for no animation", async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    const onSettled = jest.fn();
    const { rerender } = await show({ onSettled });
    await rerender(tray({ results, onSettled }));
    expect(mockScene.showResults).toHaveBeenCalledWith(results);
    expect(mockScene.throwDice).not.toHaveBeenCalled();
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it("still gives the result when the phone cannot draw in 3D", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockTrayScene.mockImplementationOnce(() => {
      throw new Error("no OpenGL");
    });
    const onSettled = jest.fn();
    const { rerender } = await show({ onSettled });
    await rerender(tray({ results, onSettled }));
    expect(onSettled).toHaveBeenCalledTimes(1);
    // The reason is written in the terminal, to find out why.
    expect(warn).toHaveBeenCalled();
  });
});
