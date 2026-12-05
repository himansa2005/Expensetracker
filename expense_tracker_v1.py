class ExpenceTracker:

    def __init__(self):
        self.items = []
        self.id = 1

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

    


