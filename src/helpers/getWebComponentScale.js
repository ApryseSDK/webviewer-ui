import getRootNode from './getRootNode';

export const getWebComponentScale = (instanceId) => {
  if (window.isApryseWebViewerWebComponent) {
    const hostContainer = getRootNode(instanceId).host;
    const containerBox = hostContainer.getBoundingClientRect();
    return {
      scaleX: containerBox.width / hostContainer.offsetWidth,
      scaleY: containerBox.height / hostContainer.offsetHeight,
    };
  }
  return {
    scaleX: 1,
    scaleY: 1,
  };
};