const { ToolNames } = window.Core.Tools;

const toolsThatCantHaveLinks = new Set([
  ToolNames.CROP,
  ToolNames.SIGNATURE,
  ToolNames.REDACTION,
  ToolNames.REDACTION2,
  ToolNames.REDACTION3,
  ToolNames.REDACTION4,
  ToolNames.STICKY,
  ToolNames.STICKY2,
  ToolNames.STICKY3,
  ToolNames.STICKY4,
]);

const toolsWithNoStyling = new Set([
  ToolNames.CROP,
  ToolNames.VIDEO_REDACTION,
  ToolNames.VIDEO_AND_AUDIO_REDACTION,
  ToolNames.AUDIO_REDACTION,
]);

export { toolsThatCantHaveLinks, toolsWithNoStyling };