import { useMemo } from 'react';
import { Text, type TextProps } from 'react-native';
import { segmentPassage, type TextSegment } from './lookupGesture';

type Props = Omit<TextProps, 'children'> & {
  chunk: string;
  offset: number;
  interactive: boolean;
  selection?: {start: number; end: number};
  highlight: {foreground: string; background: string};
  onSelectWord(segment: TextSegment, x: number, y: number): void;
};

export function ReaderPassageText({chunk, offset, interactive, selection, highlight, onSelectWord, ...textProps}: Props) {
  const segments = useMemo(() => interactive ? segmentPassage(chunk).map(local => ({
    ...local, start: local.start + offset, end: local.end + offset,
  })) : null, [chunk, offset, interactive]);

  return <Text {...textProps}>
    {segments ? segments.map(segment => {
      const selected = selection && segment.start >= selection.start && segment.end <= selection.end;
      const style = selected ? {backgroundColor:highlight.background, color:highlight.foreground} : undefined;
      return <Text key={segment.start} style={style}
        onPress={segment.word ? event => onSelectWord(segment, event.nativeEvent.pageX, event.nativeEvent.pageY) : undefined}>
        {segment.text}
      </Text>;
    }) : chunk}
  </Text>;
}
