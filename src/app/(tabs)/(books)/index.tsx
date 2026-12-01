import React, { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useReaderSections } from '../../../ReaderSections';
import { BooksScreen } from '../../../BooksScreen';
export default function BooksTab() {
  const {renderBookScreen,activateBookScreen,booksScreen}=useReaderSections();
  useFocusEffect(useCallback(() => {activateBookScreen('books');},[activateBookScreen]));
  return <>{renderBookScreen('books', <BooksScreen {...booksScreen}/>)}</>;
}
