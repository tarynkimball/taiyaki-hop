import wixData from 'wix-data';

// Record an ID before allowing a manual CMS deletion. Reject the deletion if
// the marker cannot be written. No initials or score are copied.
export async function TaiyakiScores_beforeRemove(itemId) {
  await wixData.save('TaiyakiGuards', { _id: itemId }, { suppressAuth: true });
  return itemId;
}
