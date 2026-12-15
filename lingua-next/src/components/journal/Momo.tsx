/**
 * 纸灵 Momo —— 折纸小鸟，轻量陪伴元素。
 * 纯内联 SVG（无图标库、无网络请求）：折纸的每个面用不同纸色区分，
 * 墨线描边沿用日光手账的墨色 token，尺寸由外部 class 控制。
 * 配色写在 journal.css 里（.momo-art__*），SVG 内不写死颜色。
 */
export function Momo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 132 112"
      role="img"
      aria-label="纸灵 Momo，一只折纸小鸟"
      focusable="false"
    >
      {/* 落在纸面上的淡影 */}
      <ellipse className="momo-art__shadow" cx="70" cy="101" rx="38" ry="4.5" />
      <g className="momo-art__lines">
        {/* 尾羽 */}
        <polygon className="momo-art__tail" points="8,52 40,38 33,68" />
        {/* 身体 */}
        <polygon
          className="momo-art__body"
          points="33,68 44,33 92,53 77,89 41,85"
        />
        {/* 头部 */}
        <polygon className="momo-art__head" points="92,53 113,37 123,50 96,67" />
        {/* 喙 */}
        <polygon className="momo-art__beak" points="123,50 135,46 125,61" />
        {/* 前翅（折面） */}
        <polygon className="momo-art__wing" points="47,65 82,43 78,76" />
        {/* 折痕 */}
        <polyline className="momo-art__fold" points="33,68 44,33 92,53" />
        <polyline className="momo-art__fold" points="47,65 82,43" />
      </g>
      {/* 眼睛 */}
      <circle className="momo-art__eye" cx="108" cy="49.5" r="2" />
    </svg>
  );
}

export default Momo;
