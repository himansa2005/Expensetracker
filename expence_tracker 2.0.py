import json
import os
class ExpenceTracker:

    def __init__(self, filename = "data.txt"):
        self.filename = filename
        self.items = self.load_data()
        self.id = self._get_id()
        self.savedata()

    def _get_id(self):
        if not self.items:
            return 1

        current_id =[item["id"] for item in self.items if "id"in item]
        return max(current_id,default = 0)+1

    def add_expence(self,catogery, amount):
        catogery= self.format(catogery)
        if ExpenceTracker.price_validation(amount):
            for item in self.items:
                if item["key"].lower()== catogery.lower():
                    item["value"] += amount
                    return
                  
            entry = {
            "id" :self.id,
            "key": catogery,
            "value": amount
            }
            self.items.append(entry)
            self.id +=1
            self.savedata()

    def savedata(self):
        with open(self.filename,"w", encoding="utf-8") as f:
            json.dump(self.items,f,indent=4)

    def load_data(self):
        """Reads previous data from the file if it exists."""
        if os.path.exists(self.filename) and os.path.getsize(self.filename) > 0:
            with open(self.filename, "r", encoding="utf-8") as f:
                return json.load(f)
            self.id +=1
            
        return []
        
    @staticmethod
    def price_validation(amount):
        if amount > 0:
            return True
        
        raise ValueError("Amount must be positive")


    

    @staticmethod
    def format(catogery):
        return catogery.strip().upper()

    
       

    def show_expences(self):
        print(f"{'ID':^6}|{'Catogery':^10}|{'Value':^7}")
        for item in self.items:
            print(f"{item['id']:^6}|{item['key']:^10}|{item['value']:^7}")
            

            








user = ExpenceTracker()

while True:
    print(f"\n ---WELCOME TO EXPENCE TRACKING SYSTEM ---")
    print("1. Add Expence")
    print("2. Show Expences")
    print("3. Exit")

    choice = int(input("Enter your choice: "))

    if choice== 1:
        type = input("Enter the catogery: ")
        price = int(input("Enter the value of product:"))
        user.add_expence(type, price)

    if choice == 2:
        user.show_expences()

    if choice == 3:
        print("Good bye")
        
        break

    


