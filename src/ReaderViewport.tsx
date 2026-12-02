import { createContext, useCallback, useContext, type ReactNode, useSyncExternalStore } from 'react';
import { VirtualizedList, type ListRenderItem } from 'react-native';
import { useBooksSession } from './BooksSession';
import type { Passage } from './book';
import type { PassageSource } from './passageSource';

export type ScrollToPassage = (position:number, animated:boolean) => void;

export type ReaderViewportState = {
  attachScroll(scroll:ScrollToPassage | null):void;
  passages:PassageSource;
  viewportKey:string;
  pageHeight:number;
  scrollEnabled:boolean;
  textWindow:unknown;
  renderPassage:ListRenderItem<Passage>;
  scrolling(active:boolean):void;
  commitPosition(position:number):void;
  chapterControl:ReactNode;
};

export const ReaderViewportContext = createContext<ReaderViewportState | null>(null);

export function ReaderViewport() {
  const state = useContext(ReaderViewportContext);
  const session = useBooksSession();
  const position = useSyncExternalStore(session.subscribe, session.getPosition, session.getPosition);
  const attachScroll = state?.attachScroll;
  const registerList = useCallback((instance: InstanceType<typeof VirtualizedList> | null) => {
    attachScroll?.(instance ? (index,animated) => instance.scrollToIndex({index,animated}) : null);
  }, [attachScroll]);
  if (!state) throw new Error('Missing reader viewport state');
  return <>
    <VirtualizedList
      key={state.viewportKey}
      ref={registerList}
      data={state.passages}
      getItemCount={source => source.length}
      getItem={(source,position) => source.at(position)!}
      extraData={state.textWindow}
      initialScrollIndex={position}
      getItemLayout={(_,index) => ({length:state.pageHeight,offset:state.pageHeight*index,index})}
      keyExtractor={passage => passage.id}
      pagingEnabled
      scrollEnabled={state.scrollEnabled}
      showsVerticalScrollIndicator={false}
      onScrollBeginDrag={() => state.scrolling(true)}
      onScrollEndDrag={() => state.scrolling(false)}
      onMomentumScrollBegin={() => state.scrolling(true)}
      onMomentumScrollEnd={event => {
        state.scrolling(false);
        const offset = event.nativeEvent.contentOffset.y;
        const target = Math.max(0,Math.min(state.passages.length-1,Math.round(offset/state.pageHeight)));
        state.commitPosition(target);
      }}
      renderItem={state.renderPassage}
    />
    {state.chapterControl}
  </>;
}
