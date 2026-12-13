import crypto from 'node:crypto'

function makeId(value) {
  if (value == null || value === '') {
    return crypto.randomBytes(12).toString('hex')
  }
  return String(value)
}

export class ObjectId {
  constructor(value) {
    this._value = makeId(value)
  }
  toString() {
    return this._value
  }
  toHexString() {
    return this._value
  }
  toJSON() {
    return this._value
  }
  valueOf() {
    return this._value
  }
  equals(other) {
    return String(other?._value ?? other) === this._value
  }
  static isValid(value) {
    if (value == null) return false
    if (value instanceof ObjectId) return true
    const text = String(value?._value ?? value)
    return text.length > 0
  }
  static createFromHexString(value) {
    return new ObjectId(value)
  }
}

export default ObjectId
