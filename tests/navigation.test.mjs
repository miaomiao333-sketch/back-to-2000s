import test from 'node:test'
import assert from 'node:assert/strict'
import {pageCount,clampPage,cellsOnPage,moveFocus,folderIndex,menuMove,imageIndex,stepImage,FOLDERS_PER_PAGE} from '../src/navigation.ts'
// These are the functions main.tsx really calls (the folder screen is 2 cells per row, 3 folders + a "+ New Folder" cell per page).
test('pages: 3 folders per page, never below one page of cells',()=>{
  assert.equal(FOLDERS_PER_PAGE,3);assert.equal(pageCount(1),1);assert.equal(pageCount(3),1);assert.equal(pageCount(4),2);assert.equal(pageCount(7),3)
  assert.equal(cellsOnPage(7,0),4);assert.equal(cellsOnPage(7,2),2);assert.equal(cellsOnPage(1,0),2);assert.equal(cellsOnPage(6,1),4)
})
test('paging is clamped at both ends',()=>{
  assert.equal(clampPage(0,1,3),1);assert.equal(clampPage(2,1,3),2);assert.equal(clampPage(0,-1,3),0);assert.equal(clampPage(1,-1,3),0);assert.equal(clampPage(0,1,1),0)
})
test('D-pad on a full page (cells 0 1 / 2 3): moves, and stays at every edge',()=>{
  assert.equal(moveFocus(0,4,1,0),1);assert.equal(moveFocus(1,4,1,0),1,'right at row end must not wrap');assert.equal(moveFocus(2,4,-1,0),2,'left at row start must not wrap to the row above')
  assert.equal(moveFocus(0,4,0,1),2);assert.equal(moveFocus(1,4,0,1),3);assert.equal(moveFocus(3,4,0,1),3);assert.equal(moveFocus(0,4,0,-1),0);assert.equal(moveFocus(0,4,-1,0),0)
  assert.equal(moveFocus(3,4,-1,0),2);assert.equal(moveFocus(2,4,0,-1),0)
})
test('D-pad on a short page (2 cells, 3 cells) never lands outside it',()=>{
  assert.equal(moveFocus(0,2,0,1),0);assert.equal(moveFocus(0,2,1,0),1);assert.equal(moveFocus(1,2,0,1),1)
  assert.equal(moveFocus(1,3,0,1),1,'cell 3 does not exist');assert.equal(moveFocus(2,3,1,0),2)
})
test('the add cell counts as the last folder of its page',()=>{
  assert.equal(folderIndex(0,0,4),0);assert.equal(folderIndex(0,2,4),2);assert.equal(folderIndex(0,3,4),2,'add cell -> the folder before it, as the product does')
  assert.equal(folderIndex(2,0,2),6);assert.equal(folderIndex(2,1,2),6);assert.equal(folderIndex(1,1,4),4)
})
test('MENU list stops at both ends',()=>{assert.equal(menuMove(0,-1,3),0);assert.equal(menuMove(0,1,3),1);assert.equal(menuMove(2,1,3),2)})
test('remembered picture: falls back to the first when unknown',()=>{
  assert.equal(imageIndex(['a','b','c'],'c'),2);assert.equal(imageIndex(['a','b','c'],'zzz'),0);assert.equal(imageIndex(['a'],undefined),0);assert.equal(imageIndex([],undefined),0)
})
test('MP3 stepping wraps at both ends; 0 or 1 pictures do nothing',()=>{
  const ids=['a','b','c']
  assert.equal(stepImage(ids,'a',1),'b');assert.equal(stepImage(ids,'c',1),'a');assert.equal(stepImage(ids,'a',-1),'c');assert.equal(stepImage(ids,'b',-1),'a')
  assert.equal(stepImage(ids,undefined,1),'b','no saved position counts as the first picture');assert.equal(stepImage(ids,'gone',-1),'c')
  assert.equal(stepImage(['a'],'a',1),undefined);assert.equal(stepImage([],undefined,1),undefined)
})
