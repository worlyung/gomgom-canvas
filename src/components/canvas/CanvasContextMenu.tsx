import React from "react";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
} from "@/components/ui/context-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShortcutBadge } from "./ShortcutBadge";
import {
  Copy,
  Crop,
  Scissors,
  Filter,
  Combine,
  Download,
  X,
  Layers,
  ChevronUp,
  ChevronDown,
  MoveUp,
  MoveDown,
  Video,
  FilePlus,
} from "lucide-react";
import { SpinnerIcon } from "@/components/icons";
import { checkOS } from "@/utils/os-utils";
import { exportVideoAsGif } from "@/utils/gif-export";
import type { PlacedImage, PlacedVideo } from "@/types/canvas";

interface CanvasContextMenuProps {
  selectedIds: string[];
  images: PlacedImage[];
  videos?: PlacedVideo[];
  isolateInputValue: string;
  isIsolating: boolean;
  handleDuplicate: () => void;
  handleRemoveBackground: () => void;
  handleCombineImages: () => void;
  handleDelete: () => void;
  handleIsolate: () => void;
  onEditAction?: (action: string) => void; // brush|point|text|expand-<size>|cardnews
  handleConvertToVideo?: (imageId: string) => void;
  handleVideoToVideo?: (videoId: string) => void;
  handleExtendVideo?: (videoId: string) => void;
  handleRemoveVideoBackground?: (videoId: string) => void;
  setCroppingImageId: (id: string | null) => void;
  setIsolateInputValue: (value: string) => void;
  setIsolateTarget: (id: string | null) => void;
  sendToFront: () => void;
  sendToBack: () => void;
  bringForward: () => void;
  sendBackward: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  selectedIds,
  images,
  videos = [], // Provide a default empty array
  isolateInputValue,
  isIsolating,
  handleDuplicate,
  handleRemoveBackground,
  handleCombineImages,
  handleDelete,
  handleIsolate,
  onEditAction,
  handleConvertToVideo,
  handleVideoToVideo,
  handleExtendVideo,
  handleRemoveVideoBackground,
  setCroppingImageId,
  setIsolateInputValue,
  setIsolateTarget,
  sendToFront,
  sendToBack,
  bringForward,
  sendBackward,
}) => {
  return (
    <ContextMenuContent>
      {/* Run 제거 — 하단 바 ▶ 실행(Ctrl+Enter)과 하는 일이 같아서 중복이었다 */}
      <ContextMenuItem
        onClick={handleDuplicate}
        disabled={selectedIds.length === 0}
        className="flex items-center gap-2"
      >
        <Copy className="h-4 w-4" />
        복제
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() => {
          if (selectedIds.length === 1) {
            setCroppingImageId(selectedIds[0]);
          }
        }}
        disabled={
          selectedIds.length !== 1 ||
          videos?.some((v) => selectedIds.includes(v.id))
        }
        className="flex items-center gap-2"
      >
        <Crop className="h-4 w-4" />
        자르기
      </ContextMenuItem>
      {/* fal 전용 기능(배경제거·영상변환·객체분리)은 gpt-image-2 전환으로 제거됨 */}
      {onEditAction &&
        selectedIds.length === 1 &&
        images.some((img) => img.id === selectedIds[0]) && (
          <>
            {/* 왼쪽 도구 팔레트와 같은 묶음: 수정 / 배경 분리 / 전개 / 생성 */}
            <ContextMenuSub>
              <ContextMenuSubTrigger className="flex items-center gap-2">
                🖌 수정
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-64">
                <ContextMenuItem onClick={() => onEditAction("brush")}>
                  🖌 부분수정 — 고칠 부분 칠하기
                </ContextMenuItem>
                <ContextMenuItem onClick={() => onEditAction("point")}>
                  📍 포인트수정 — 고칠 것 콕 찍기
                </ContextMenuItem>
                <ContextMenuItem onClick={() => onEditAction("text")}>
                  ✏️ 글자수정 — 글자 칠하고 새 문구
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuSub>
              <ContextMenuSubTrigger className="flex items-center gap-2">
                ✂️ 배경 분리
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-64">
                <ContextMenuItem onClick={() => onEditAction("cutout")}>
                  ✂️ 오려내기 — 원본 그대로, 배경만 투명 (무료)
                </ContextMenuItem>
                <ContextMenuItem onClick={() => onEditAction("removebg")}>
                  🫥 배경 제거 — AI가 피사체를 다시 그림
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuSub>
              <ContextMenuSubTrigger className="flex items-center gap-2">
                ⤢ 전개
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-64">
                <ContextMenuItem
                  onClick={() => onEditAction("expand-1536x1024")}
                >
                  ↔ 가로로 전개
                </ContextMenuItem>
                <ContextMenuItem
                  onClick={() => onEditAction("expand-1024x1536")}
                >
                  ↕ 세로로 전개
                </ContextMenuItem>
                <ContextMenuItem
                  onClick={() => onEditAction("expand-1024x1024")}
                >
                  ⬜ 정사각 전개
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuSub>
              <ContextMenuSubTrigger className="flex items-center gap-2">
                🗂 생성
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-64">
                <ContextMenuItem onClick={() => onEditAction("carousel")}>
                  이 이미지로 카드뉴스 만들기
                </ContextMenuItem>
                <ContextMenuItem onClick={() => onEditAction("cardnews")}>
                  🗂 카드뉴스 페이지 생성 — 이 이미지를 표지로
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
          </>
        )}
      {/* Temporarily disabled Video to Video option
      {selectedIds.length === 1 &&
        handleVideoToVideo &&
        videos?.some((v) => v.id === selectedIds[0]) && (
          <ContextMenuItem
            onClick={() => {
              handleVideoToVideo(selectedIds[0]);
            }}
            className="flex items-center gap-2"
          >
            <Video className="h-4 w-4" />
            Video to Video
          </ContextMenuItem>
        )} */}
      {selectedIds.length === 1 &&
        handleExtendVideo &&
        videos?.some((v) => v.id === selectedIds[0]) && (
          <ContextMenuItem
            onClick={() => {
              handleExtendVideo(selectedIds[0]);
            }}
            className="flex items-center gap-2"
          >
            <FilePlus className="h-4 w-4" />
            Extend Video
          </ContextMenuItem>
        )}
      {selectedIds.length === 1 &&
        handleRemoveVideoBackground &&
        videos?.some((v) => v.id === selectedIds[0]) && (
          <ContextMenuItem
            onClick={() => {
              handleRemoveVideoBackground(selectedIds[0]);
            }}
            className="flex items-center gap-2"
          >
            <Scissors className="h-4 w-4" />
            Remove Video Background
          </ContextMenuItem>
        )}
      {false && (
        <ContextMenuSub>
          <ContextMenuSubTrigger
            disabled={
              selectedIds.length !== 1 ||
              videos?.some((v) => selectedIds.includes(v.id))
            }
            className="flex items-center gap-2"
            onMouseEnter={() => {
              // Reset input value and set target when hovering over the submenu trigger
              setIsolateInputValue("");
              if (
                selectedIds.length === 1 &&
                !videos?.some((v) => v.id === selectedIds[0])
              ) {
                setIsolateTarget(selectedIds[0]);
              }
            }}
          >
            <Filter className="h-4 w-4" />
            Isolate Object
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            className="w-72 p-3"
            sideOffset={10}
            onPointerDownOutside={(e) => e.preventDefault()}
          >
            <div
              className="flex flex-col gap-2"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Label
                htmlFor="isolate-context-input"
                className="text-sm font-medium"
              >
                What to isolate:
              </Label>
              <div className="flex gap-2">
                <Input
                  id="isolate-context-input"
                  type="text"
                  placeholder="e.g. car, face, person"
                  value={isolateInputValue}
                  onChange={(e) => setIsolateInputValue(e.target.value)}
                  style={{ fontSize: "16px" }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      isolateInputValue.trim() &&
                      !isIsolating
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      handleIsolate();
                    }
                  }}
                  onFocus={(e) => {
                    // Select all text on focus for easier replacement
                    e.target.select();
                  }}
                  className="flex-1"
                  autoFocus
                  disabled={isIsolating}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isolateInputValue.trim() && !isIsolating) {
                      handleIsolate();
                    }
                  }}
                  disabled={!isolateInputValue.trim() || isIsolating}
                >
                  {isIsolating ? (
                    <>
                      <SpinnerIcon className="h-4 w-4 animate-spin mr-1 text-white" />
                      <span className="text-white">Processing...</span>
                    </>
                  ) : (
                    <>
                      <span className="text-white">Run</span>
                      <span className="flex flex-row space-x-0.5">
                        <kbd className="flex items-center justify-center text-white tracking-tighter rounded-xl border px-1 font-mono bg-white/10 border-white/10 h-6 min-w-6 text-xs">
                          ↵
                        </kbd>
                      </span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </ContextMenuSubContent>
        </ContextMenuSub>
      )}
      <ContextMenuItem
        onClick={handleCombineImages}
        disabled={selectedIds.length < 2}
        className="flex items-center gap-2"
      >
        <Combine className="h-4 w-4" />
        이미지 합치기
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger
          disabled={
            selectedIds.length === 0 ||
            videos?.some((v) => selectedIds.includes(v.id))
          }
          className="flex items-center gap-2"
        >
          <Layers className="h-4 w-4" />
          쌓임 순서
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="w-64" sideOffset={10}>
          <ContextMenuItem
            onClick={sendToFront}
            disabled={selectedIds.length === 0}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <MoveUp className="h-4 w-4" />
              <span>맨 앞으로</span>
            </div>
            <ShortcutBadge
              variant="alpha"
              size="xs"
              shortcut={
                checkOS("Win") || checkOS("Linux") ? "ctrl+]" : "meta+]"
              }
            />
          </ContextMenuItem>
          <ContextMenuItem
            onClick={bringForward}
            disabled={selectedIds.length === 0}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <ChevronUp className="h-4 w-4" />
              <span>앞으로</span>
            </div>
            <ShortcutBadge variant="alpha" size="xs" shortcut="]" />
          </ContextMenuItem>
          <ContextMenuItem
            onClick={sendBackward}
            disabled={selectedIds.length === 0}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <ChevronDown className="h-4 w-4" />
              <span>뒤로</span>
            </div>
            <ShortcutBadge variant="alpha" size="xs" shortcut="[" />
          </ContextMenuItem>
          <ContextMenuItem
            onClick={sendToBack}
            disabled={selectedIds.length === 0}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <MoveDown className="h-4 w-4" />
              <span>맨 뒤로</span>
            </div>
            <ShortcutBadge
              variant="alpha"
              size="xs"
              shortcut={
                checkOS("Win") || checkOS("Linux") ? "ctrl+[" : "meta+["
              }
            />
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
      {selectedIds.length === 1 &&
        videos?.some((v) => v.id === selectedIds[0]) && (
          <ContextMenuItem
            onClick={async () => {
              const video = videos.find((v) => v.id === selectedIds[0]);
              if (video) {
                try {
                  await exportVideoAsGif(video.src);
                } catch (error) {
                  console.error("Failed to export GIF:", error);
                }
              }
            }}
            className="flex items-center gap-2"
          >
            <Video className="h-4 w-4" />
            Export GIF
          </ContextMenuItem>
        )}
      <ContextMenuItem
        onClick={async () => {
          for (const id of selectedIds) {
            const image = images.find((img) => img.id === id);
            const video = videos?.find((vid) => vid.id === id);

            if (image) {
              const link = document.createElement("a");
              const hint = image.promptHint || "이미지";
              link.download = `${hint}_${new Date().toISOString().slice(0, 10)}.png`;
              link.href = image.src;
              link.click();
            } else if (video) {
              try {
                // For videos, we need to fetch as blob to force download
                const response = await fetch(video.src);
                const blob = await response.blob();
                const blobUrl = URL.createObjectURL(blob);

                const link = document.createElement("a");
                link.download = `video-${Date.now()}.mp4`;
                link.href = blobUrl;
                link.click();

                // Clean up the blob URL after a short delay
                setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
              } catch (error) {
                console.error("Failed to download video:", error);
                // Fallback to regular download if fetch fails
                const link = document.createElement("a");
                link.download = `video-${Date.now()}.mp4`;
                link.href = video.src;
                link.target = "_blank";
                link.click();
              }
            }
          }
        }}
        disabled={selectedIds.length === 0}
        className="flex items-center gap-2"
      >
        <Download className="h-4 w-4" />
        다운로드
      </ContextMenuItem>
      <ContextMenuItem
        onClick={handleDelete}
        disabled={selectedIds.length === 0}
        className="flex items-center gap-2 text-destructive"
      >
        <X className="h-4 w-4" />
        삭제
      </ContextMenuItem>
    </ContextMenuContent>
  );
};
