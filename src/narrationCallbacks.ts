type Callbacks = {
  progress(position:number):void;
  finish():void;
  failed(error:unknown):void;
};

export function guardNarrationCallbacks(isCurrent:()=>boolean, callbacks:Callbacks) {
  return {
    onPosition(position:number) {
      if (isCurrent()) callbacks.progress(position);
    },
    onFinish() {
      if (isCurrent()) callbacks.finish();
    },
    onError(error:unknown) {
      if (isCurrent()) callbacks.failed(error);
    },
  };
}
